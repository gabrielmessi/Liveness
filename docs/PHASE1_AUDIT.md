# Auditoria da Fase 1 — baseline PAD

**Estado:** a paridade sintética do MiniFASNet-V2 foi aprovada anteriormente. A validação de entrada de produção do V1SE foi corrigida em 17/12/2026: o CI agora testa V2 em [0,1] e V1SE em [0,255]. A nova execução do workflow está pendente; a validação com imagens reais continua aberta.

## Constatações confirmadas no código atual

1. **Modelo único:** `pad-engine.js` carrega apenas um MiniFASNet-V2. O teste oficial Minivision percorre os modelos disponíveis no diretório e soma as predições. A referência inclui mais de uma variante.
2. **Índice de classe confirmado:** a paridade ONNX/PyTorch demonstrou logits equivalentes; o `test.py` oficial declara índice 1 como real. A descrição de ordem de classes na model card ONNX é inconsistente.
3. **Escala de entrada:** o pré-processador converte BGR para float32 NCHW e divide por 255. Isso é compatível com o contrato [0,1] documentado pelo `ToTensor` oficial e pela model card ONNX. Não é a causa comprovada dos falsos positivos e não deve ser removida por tentativa.
4. **Detector diferente:** a caixa facial é calculada pelos extremos de todos os landmarks do MediaPipe; a referência usa RetinaFace. Mesmo com a mesma fórmula de expansão, a região efetivamente analisada pode ser diferente.
5. **Proporção diferente:** a POC solicita 1280×720 como dimensões ideais. O teste de referência verifica proporção largura/altura 3:4. É necessário registrar a dimensão real da câmera e avaliar o enquadramento compatível.
6. **Redimensionamento diferente:** o navegador usa `canvas.drawImage`; a referência usa seu pipeline OpenCV/PIL. A equivalência precisa ser medida, não presumida.
7. **Pós-processamento confirmado:** os artefatos ONNX retornam logits e não incluem softmax na saída. O adaptador aplica softmax uma única vez.
10. **Faixa V1SE corrigida no teste de paridade:** o código de inferência Yakhyo mantém pixels BGR em float32 [0,255]. O teste de paridade anterior reutilizava por engano os tensores [0,1] do V2 para o V1SE; agora os fixtures do V1SE são multiplicados por 255 e o CI verifica a faixa usada em produção. Isso corrige a validação do contrato, não demonstra por si só que o modelo está correto para imagens reais.
8. **Votação experimental:** oito amostras e seis votos não são uma calibração estatística. Frames próximos são correlacionados e não podem ser contados como observações independentes.
9. **Desafio ativo demonstrativo:** blink/sorriso é verificado por blendshapes do MediaPipe e não está integrado como requisito de decisão seguro.

## Hipóteses para o falso positivo observado

O resultado de classe 2 predominante em uma captura genuína é compatível com pelo menos três explicações ainda abertas:

- índice de classe incompatível entre ONNX e upstream;
- entrada visual diferente da referência por caixa facial, proporção e interpolação;
- baseline/modelo único insuficiente ou inadequado ao cenário.

A escala [0,1] não deve ser apontada como culpada sem paridade; ela está alinhada com o contrato documentado do `ToTensor`.

## Próximas ações técnicas

1. Obter o checkpoint PyTorch original e o ONNX fixado, com licenças e hashes registrados.
2. Criar um conjunto pequeno, consentido e anonimizado de recortes de referência; gerar um tensor canônico e alimentá-lo nos dois runtimes.
3. Comparar os valores de saída antes do softmax, com tolerância numérica definida.
4. Inspecionar o grafo ONNX para saber se a saída já está normalizada.
5. Reproduzir RetinaFace e crop de referência, ou documentar precisamente a diferença antes de comparar.
6. Medir o formato real da câmera em iOS/iPadOS, Android e desktop; comparar 3:4 com a configuração atual.
7. Avaliar o segundo modelo do pipeline de referência somente depois de confirmar artefato, licença, input/output e paridade.
8. Substituir a heurística temporal por uma regra calibrada somente após obter dados de desenvolvimento e teste independentes.

## Limites deste diagnóstico

A paridade executou o checkpoint e o ONNX em três tensores sintéticos determinísticos. Isso valida equivalência numérica entre runtimes, não desempenho de PAD em imagens reais. Não foram medidos APCER/BPCER nem testada câmera real.


## Trabalho adicional realizado

- Extraída a conversão RGBA → BGR float32 NCHW [0,1] para função testável isoladamente.
- Criado `tests/pad-preprocessor.test.mjs`: cinco testes passaram localmente, incluindo 500 caixas determinísticas comparadas com transcrição independente de `CropImage._get_new_box`, casos de borda, validação de caixas e ordem/escala de canais.
- Criado `pad-output.js` para distinguir um vetor de probabilidades já normalizado de logits e evitar softmax duplicado; três testes adicionais passaram.
- Após a paridade, o motor usa o mapeamento confirmado (classe 1 = real) e interpreta explicitamente a saída como logits. A interface continua marcando o resultado como experimental e não autoriza registro de ponto.
- Criado `tests/pad_parity.py` para baixar os artefatos fixados, verificar os SHA-256 do checkpoint e do ONNX, instanciar o modelo oficial PyTorch e comparar logits/probabilidades e argmax em três tensores determinísticos.
- Criado workflow `.github/workflows/pad-parity.yml` para executar os testes de pré-processamento e paridade.
- Corrigido `tests/pad_parity.py`: V2 é comparado com entrada [0,1] e V1SE com entrada [0,255], conforme seus respectivos caminhos de inferência.
- `pad-engine.js` e `app.js` agora expõem recorte e estatísticas de entrada separadamente para cada modelo. Isso evita que a interface mostre somente o tensor do V2 como se representasse o ensemble.

## Bloqueio para encerrar a Fase 1

A execução do workflow #36 foi disparada pela alteração da faixa de entrada do V1SE e ainda precisa terminar. A branch de desenvolvimento continua isolada em `poc/liveness-hibrido`; a `main` não foi alterada.

A divergência entre os modelos continua sem causa raiz confirmada. O próximo teste em dispositivo deve comparar os recortes e as estatísticas individuais agora exibidos pela interface. Não há autorização para calibrar limiares, aprovar vivacidade ou liberar registro de ponto.
