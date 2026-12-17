# Auditoria da Fase 1 — baseline PAD

**Estado:** a paridade sintética PyTorch/ONNX dos dois modelos foi aprovada no workflow #36: V2 em BGR [0,1] e V1SE em BGR [0,255]. A validação com imagens reais continua aberta.

## Constatações confirmadas no código atual

1. **Ensemble:** `pad-engine.js` carrega MiniFASNet-V2 e MiniFASNet-V1SE, mantendo as entradas e evidências separadas. O teste oficial MiniVision percorre os modelos disponíveis no diretório e soma as predições.
2. **Índice de classe confirmado:** a paridade ONNX/PyTorch demonstrou logits equivalentes; o `test.py` oficial declara índice 1 como real. A descrição de ordem de classes na model card ONNX é inconsistente.
3. **Escala de entrada:** o pré-processador converte BGR para float32 NCHW e divide por 255. Isso é compatível com o contrato [0,1] documentado pelo `ToTensor` oficial e pela model card ONNX. Não é a causa comprovada dos falsos positivos e não deve ser removida por tentativa.
4. **Detector diferente:** a caixa facial é calculada pelos extremos de todos os landmarks do MediaPipe; a referência MiniVision usa RetinaFace. A caixa dos landmarks não é equivalente à caixa de detecção RetinaFace e pode alterar substancialmente o contexto visual recebido pelo PAD. A interface agora expõe dimensões da captura, proporção e caixa facial de origem para permitir comparar cada captura.
5. **Proporção diferente:** a POC solicita 1280×720 como dimensões ideais. O teste oficial MiniVision rejeita imagens cuja largura/altura não seja 3:4 (imagem em retrato 3:4). A proporção real agora é exibida no diagnóstico; não foi imposta uma rotação ou proporção artificial à câmera.
6. **Redimensionamento diferente:** o navegador usa `canvas.drawImage`; a referência usa OpenCV. A equivalência de interpolação e amostragem ainda não foi demonstrada e permanece uma hipótese de divergência.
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

O workflow #36 concluiu com sucesso os testes JS e a paridade sintética PyTorch/ONNX dos dois modelos. A branch de desenvolvimento continua isolada em `poc/liveness-hibrido`; a `main` não foi alterada.

A divergência entre os modelos continua sem causa raiz confirmada. O próximo teste em dispositivo deve comparar os recortes e as estatísticas individuais agora exibidos pela interface. Não há autorização para calibrar limiares, aprovar vivacidade ou liberar registro de ponto.


## Investigação da divergência — geometria da captura

A implementação oficial MiniVision `test.py` chama `check_image` e exige `width/height == 3/4`; em seguida usa RetinaFace para obter a caixa facial. A implementação atual usa os extremos dos landmarks do MediaPipe e não restringe a proporção da câmera. O código de Yakhyo confirma escalas 2.7 (V2) e 4.0 (V1SE), mas também parte de uma caixa facial externa fornecida pelo detector.

Foi adicionado diagnóstico local, sem alterar os tensores nem os limiares:
- dimensões reais do frame e proporção largura/altura;
- indicação se a proporção corresponde ao requisito 3:4 do teste MiniVision;
- coordenadas e dimensões da caixa facial derivada dos landmarks;
- os recortes por modelo continuam exibidos separadamente.

Próxima comparação: obter a mesma imagem de teste consentida, aplicar RetinaFace e MediaPipe, comparar as caixas e então comparar os tensores após recorte/redimensionamento. Não se deve concluir que a proporção ou a caixa causou a divergência apenas por esta diferença documental.
