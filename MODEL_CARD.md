# MiniFASNet-V2 — registro do artefato

- Modelo: MiniFASNet-V2, variante 2.7_80x80.
- Distribuição ONNX: garciafido/minifasnet-v2-anti-spoofing-onnx.
- Revisão imutável: d29c87568ca9b5662da803b10f217c4db20b142b.
- Arquivo: minifasnet_v2.onnx.
- Tamanho esperado: 1.744.116 bytes.
- SHA-256 esperado: d7b3cd9ba8a7ceb13baa8c4720902e27ca3112eff52f926c08804af6b6eecc7b.
- Licença declarada na model card: Apache-2.0.
- Origem dos pesos: minivision-ai/Silent-Face-Anti-Spoofing, checkpoint 2.7_80x80_MiniFASNetV2.
- Entrada: float32 [1,3,80,80], BGR, valores [0,1].
- Recorte: caixa facial expandida em até 2,7×, preservando proporção e ajustando limites ao frame, redimensionada para 80×80.
- Saída: três valores; a ordem de classes está em verificação.

## Verificações de segurança

O app baixa o artefato de uma revisão fixa e valida tamanho e SHA-256 antes de abrir a sessão ONNX. Se qualquer verificação falhar, o motor PAD não inicia.

## Pré-processamento

A geometria do recorte foi alinhada ao método `CropImage._get_new_box` do projeto original da Minivision: escala limitada pelas dimensões do frame, expansão proporcional da caixa, deslocamento para dentro dos limites, truncamento dos quatro cantos e recorte inclusivo. O tensor é convertido de RGBA para BGR, float32 NCHW, com divisão por 255.

A caixa facial, porém, é calculada a partir dos landmarks do MediaPipe, enquanto a implementação original usa a caixa de um detector RetinaFace. Portanto, a geometria matemática do crop foi alinhada, mas a caixa de entrada ainda não é idêntica à referência.

## Mapeamento de classes — pendente de paridade

O `test.py` oficial da Minivision considera `argmax == 1` como rosto real. A model card publicada junto ao ONNX descreve a saída na ordem `[live, print-attack, replay-attack]`, o que implicaria índice 0 para live. Essas duas descrições são conflitantes.

A implementação mantém índice 1 apenas como convenção provisória do código upstream e agora exibe as três pontuações individualmente. **Não se deve concluir que a classificação esteja correta até comparar, para a mesma imagem e o mesmo tensor pré-processado, as saídas do checkpoint PyTorch original e deste ONNX.** A conversão declara pesos bit-equivalentes, mas essa declaração não substitui o teste numérico de paridade.

## Limitações

O checkpoint é um classificador PAD de imagem única. Não constitui prova criptográfica de câmera física, não detecta todos os ataques (por exemplo, injeção de câmera virtual, máscaras 3D ou ataques desconhecidos) e não autentica identidade. O score não é uma probabilidade calibrada de segurança. A agregação temporal de oito amostras com seis votos é uma heurística experimental, não uma validação certificada.

## Referências

- https://huggingface.co/garciafido/minifasnet-v2-anti-spoofing-onnx
- https://github.com/minivision-ai/Silent-Face-Anti-Spoofing/blob/master/test.py
- https://github.com/minivision-ai/Silent-Face-Anti-Spoofing/blob/master/src/anti_spoof_predict.py
- https://github.com/minivision-ai/Silent-Face-Anti-Spoofing/blob/master/src/generate_patches.py


## Segundo modelo do pipeline de referência — ainda não integrado

A pasta oficial `resources/anti_spoof_models` também contém `4_0_0_80x80_MiniFASNetV1SE.pth` (1.856.130 bytes no repositório consultado). O nome indica escala de recorte 4.0, entrada 80×80 e arquitetura MiniFASNetV1SE. A implementação oficial soma as saídas dos modelos encontrados no diretório.

Esse checkpoint é candidato à avaliação da estratégia multi-modelo, não uma dependência já validada desta POC. Antes de usá-lo no navegador, precisamos fixar revisão e hash SHA-256, confirmar licença/proveniência, reproduzir seu pré-processamento com escala 4.0, exportar para ONNX e executar paridade PyTorch/ONNX. Não integrar nem somar scores antes dessas verificações.

Fonte do checkpoint e diretório upstream: https://github.com/minivision-ai/Silent-Face-Anti-Spoofing/tree/master/resources/anti_spoof_models
