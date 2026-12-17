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
- Recorte: caixa facial quadrada centrada, escala 2.7, redimensionada para 80x80.
- Saída: 3 scores; a classe 1 representa rosto real segundo o test.py oficial da Minivision. Classes 0 e 2 são apresentações não reais, sem subdivisão assumida neste projeto.

## Verificações de segurança

O app baixa o artefato de uma revisão fixa e valida tamanho e SHA-256 antes da inferência. Se qualquer verificação falhar, o motor PAD não inicia.

## Limitações

O checkpoint é um classificador PAD de imagem única. Não constitui prova criptográfica de câmera física, não detecta todos os ataques (por exemplo, injeção de câmera virtual, máscaras 3D ou ataques desconhecidos) e não autentica identidade. O score não é uma probabilidade calibrada de segurança. A agregação temporal desta POC é uma heurística experimental, não uma validação certificada.

A documentação pública da conversão ONNX descreve uma ordem de classes diferente da convenção do projeto original. Por segurança, a implementação segue a convenção do código oficial de inferência da Minivision (classe 1 = real); a equivalência numérica deste artefato exportado ainda deve ser confirmada com um conjunto de referência antes de qualquer uso operacional.

## Referências

- https://huggingface.co/garciafido/minifasnet-v2-anti-spoofing-onnx
- https://github.com/minivision-ai/Silent-Face-Anti-Spoofing/blob/master/test.py
- https://github.com/minivision-ai/Silent-Face-Anti-Spoofing/blob/master/src/anti_spoof_predict.py
