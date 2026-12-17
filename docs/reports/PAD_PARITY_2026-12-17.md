# Relatório de paridade — MiniFASNet-V2

**Data:** 17/12/2026  
**Workflow:** GitHub Actions #13 — [execução 50093460998](https://github.com/gabrielmessi/Liveness/actions/runs/50093460998)  
**Commit testado:** `7ae388c9081ff5b66b8267ab08a8491e9b6c0bbd)

## Resultado

**RESULTADO: APROVADO**

- Checkpoint PyTorch SHA-256: `a5eb02e1843f19b5386b953cc4c9f011c3f985d0ee2bb9819eea9a142099bec0`
- ONNX SHA-256: `d7b3cd9ba8a7ceb13baa8c4720902e27ca3112eff52f926c08804af6b6eecc7b`
- PyTorch: `2.2.2+cpu`
- ONNX Runtime: `1.20.1`
- Tolerância definida: `1e-4`
- Maior diferença absoluta observada: `3.814697265625e-06`
- Fixtures: tensor zero, rampa determinística e tensor pseudoaleatório com seed fixa.
- Argmax: PyTorch e ONNX coincidiram nas três fixtures.

## Conclusões técnicas

1. **O ONNX retorna logits, não probabilidades softmax.** A saída do grafo termina em `MatMul`, e os valores de saída coincidem com os logits PyTorch com erro máximo de aproximadamente (3.8 \times 10^{-6}). A descrição da model card que afirma saída softmax está incorreta para este artefato.
2. **O mapeamento de classe fica resolvido.** A implementação oficial Minivision define `argmax == 1` como rosto real. Como os logits ONNX reproduzem numericamente os logits PyTorch, o índice 1 é a classe real deste artefato.
3. **A escala de entrada está correta.** O contrato BGR float32 NCHW em [0,1] é compatível com o `ToTensor()` upstream e com a origem do ONNX.
4. **O softmax adicional é necessário exatamente uma vez.** O adaptador agora trata o contrato deste modelo explicitamente como logits e aplica softmax uma vez para exibir scores normalizados.
5. **O problema anterior não era um índice de classe invertido na implementação.** O teste do usuário em que a classe 2 predominou ainda indica que o modelo classificou aquele tensor como classe 2. O próximo diagnóstico deve focar o conteúdo do recorte, o detector que fornece a caixa facial e a adequação do modelo ao cenário.

## O que este teste não prova

- As fixtures são tensores sintéticos, não uma avaliação de pessoas reais ou ataques.
- Paridade de execução não prova que o modelo é preciso ou que generaliza para a câmera/dispositivo do usuário.
- Não mede APCER, BPCER, taxa de inconclusão ou latência em aparelho.
- Não valida equivalência entre a caixa MediaPipe usada na POC e a caixa RetinaFace do pipeline de referência.
- Não valida o segundo modelo MiniFASNetV1SE nem a fusão dos dois modelos.

## Próxima etapa

Usar o contrato agora confirmado em testes de imagem consentidos e comparar o recorte gerado pela caixa MediaPipe com uma caixa de detector de referência. Só depois calibrar limiares ou avaliar a fusão com MiniFASNetV1SE.


## Adendo — correção do contrato de escala (17/12/2026)

A conclusão anterior sobre a escala do V2 foi revogada. A implementação efetiva da Minivision em `src/data_io/functional.py` comenta a divisão por 255 e retorna `img.float()`. Portanto, o V2 deve receber BGR float32 [0,255]. A primeira execução de paridade usou fixtures [0,1] e não validou a escala de produção.

A branch `fix/v2-input-range-0-255` corrige a configuração do V2, o pré-processador, os testes de contrato e as fixtures PyTorch/ONNX para [0,255] em ambos os modelos. A nova execução do CI é a validação numérica relevante para este contrato. Mesmo com paridade aprovada, ainda será necessário testar imagens reais consentidas para avaliar desempenho PAD.
