# MiniFASNet-V2 — registro do artefato

- Modelo: MiniFASNet-V2, variante 2.7_80x80.
- Distribuição ONNX: garciafido/minifasnet-v2-anti-spoofing-onnx.
- Revisão imutável: d29c87568ca9b5662da803b10f217c4db20b142b.
- Arquivo: minifasnet_v2.onnx.
- Tamanho esperado: 1.744.116 bytes.
- SHA-256 esperado: d7b3cd9ba8a7ceb13baa8c4720902e27ca3112eff52f926c08804af6b6eecc7b.
- Licença declarada na model card: Apache-2.0.
- Origem dos pesos: minivision-ai/Silent-Face-Anti-Spoofing, checkpoint 2.7_80x80_MiniFASNetV2.
- Entrada: float32 [1,3,80,80], BGR, valores [0,255].
- Recorte: caixa facial expandida em até 2,7×, preservando proporção e ajustando limites ao frame, redimensionada para 80×80.
- Saída: três logits float32; o índice 1 é a classe real segundo o teste oficial Minivision.

## Verificações de segurança

O app baixa o artefato de uma revisão fixa e valida tamanho e SHA-256 antes de abrir a sessão ONNX. Se qualquer verificação falhar, o motor PAD não inicia.

## Pré-processamento

A geometria do recorte foi alinhada ao método `CropImage._get_new_box` do projeto original da Minivision: escala limitada pelas dimensões do frame, expansão proporcional da caixa, deslocamento para dentro dos limites, truncamento dos quatro cantos e recorte inclusivo. O tensor é convertido de RGBA para BGR, float32 NCHW, preservando a intensidade original dos pixels em [0,255], sem divisão por 255.

A caixa facial, porém, é calculada a partir dos landmarks do MediaPipe, enquanto a implementação original usa a caixa de um detector RetinaFace. Portanto, a geometria matemática do crop foi alinhada, mas a caixa de entrada ainda não é idêntica à referência.

## Saída e mapeamento de classes — confirmados por paridade

O ONNX **retorna logits**, não probabilidades softmax. O teste reproduzível executou o checkpoint PyTorch e o ONNX com os mesmos três tensores determinísticos. A maior diferença absoluta foi `3.814697265625e-06`, abaixo da tolerância `1e-4`, e o argmax coincidiu nas três fixtures.

O teste oficial Minivision declara `argmax == 1` como rosto real. Como o ONNX reproduz numericamente os logits do PyTorch, o mapeamento correto deste artefato é **classe 1 = real**; classes 0 e 2 são classes de ataque no contrato upstream. A descrição de ordem `[live, print-attack, replay-attack]` publicada na model card ONNX é inconsistente com o modelo original e com a paridade observada.

O adaptador aplica softmax uma única vez, após receber os logits. O motor já utiliza o índice 1 confirmado, mas os scores permanecem não calibrados e a classificação é apenas experimental.

Relatório reproduzível: [docs/reports/PAD_PARITY_2026-12-17.md](docs/reports/PAD_PARITY_2026-12-17.md). Workflow: [GitHub Actions #9](https://github.com/gabrielmessi/Liveness/actions/runs/50092980781).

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


## Segundo modelo do ensemble — MiniFASNet-V1SE

A POC agora carrega também o modelo V1SE usado pelo pipeline de referência:

- Variante: MiniFASNetV1SE, 4.0_80x80.
- Distribuição ONNX: release `weights` de `yakhyo/face-anti-spoofing`.
- Arquivo: `MiniFASNetV1SE.onnx`.
- Tamanho: 1.742.335 bytes.
- SHA-256: `ebab7f90c7833fbccd46d3a555410e78d969db5438e169b6524be444862b3676`.
- Checkpoint PyTorch correspondente publicado no mesmo release: `MiniFASNetV1SE.pth`, SHA-256 `db63bfb95078dd710c6261dee6b8b790f83644bdc784b79a803f50463dee3df8`.
- Recorte: escala 4,0×.
- Entrada: BGR float32 NCHW [1,3,80,80], valores [0,255] conforme ao pré-processamento de inferência do repositório Yakhyo.
- Saída esperada: três logits; classe 1 = real conforme convenção Minivision.

O runtime executa V2 com escala 2,7× e V1SE com escala 4,0×. Cada saída recebe softmax uma vez e as probabilidades são combinadas por média, equivalente em classe vencedora à soma de probabilidades da implementação original. A paridade numérica dos dois modelos/PyTorch é executada com tensores BGR em [0,255], exatamente como nos caminhos de produção. Os testes anteriores usavam fixtures [0,1] para V2 e só escalavam V1SE, portanto não validavam a faixa efetiva do V2. O script foi corrigido para usar a mesma faixa [0,255] nos dois modelos; a aprovação do CI ainda precisa ser confirmada.

Fonte do artefato: https://github.com/yakhyo/face-anti-spoofing/releases/tag/weights
Fonte do pipeline original: https://github.com/minivision-ai/Silent-Face-Anti-Spoofing


## Correção do contrato de entrada V2 — 17/12/2026

O código efetivo em `src/data_io/functional.py` da Minivision contém `return img.float()`; as chamadas a `div(255)` estão comentadas. A descrição genérica do `ToTensor` não reflete esse comportamento. A faixa correta do V2 é BGR float32 [0,255], sem normalização por 255. O pré-processador e a configuração de produção foram corrigidos. A validação de paridade atualizada compara PyTorch e ONNX usando tensores [0,255] para ambos os modelos.
