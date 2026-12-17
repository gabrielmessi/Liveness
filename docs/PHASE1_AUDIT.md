# Auditoria da Fase 1 — baseline PAD

**Estado:** diagnóstico estático concluído parcialmente. Paridade numérica e validação em dispositivo ainda não executadas.

## Constatações confirmadas no código atual

1. **Modelo único:** `pad-engine.js` carrega apenas um MiniFASNet-V2. O teste oficial Minivision percorre os modelos disponíveis no diretório e soma as predições. A referência inclui mais de uma variante.
2. **Índice de classe pendente:** a POC usa `LIVE_CLASS_INDEX = 1`, seguindo o teste oficial. A descrição do ONNX sugere uma ordem diferente. O índice não deve ser alterado até comparar PyTorch e ONNX com o mesmo tensor.
3. **Escala de entrada:** o pré-processador converte BGR para float32 NCHW e divide por 255. Isso é compatível com o contrato [0,1] documentado pelo `ToTensor` oficial e pela model card ONNX. Não é a causa comprovada dos falsos positivos e não deve ser removida por tentativa.
4. **Detector diferente:** a caixa facial é calculada pelos extremos de todos os landmarks do MediaPipe; a referência usa RetinaFace. Mesmo com a mesma fórmula de expansão, a região efetivamente analisada pode ser diferente.
5. **Proporção diferente:** a POC solicita 1280×720 como dimensões ideais. O teste de referência verifica proporção largura/altura 3:4. É necessário registrar a dimensão real da câmera e avaliar o enquadramento compatível.
6. **Redimensionamento diferente:** o navegador usa `canvas.drawImage`; a referência usa seu pipeline OpenCV/PIL. A equivalência precisa ser medida, não presumida.
7. **Pós-processamento ainda não confirmado:** a POC aplica softmax às três saídas ONNX. O upstream aplica softmax aos logits PyTorch; falta confirmar se o grafo ONNX já inclui softmax.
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

Esta auditoria é leitura estática de código e comparação com a implementação de referência. Não executou o modelo PyTorch, não mediu diferenças ONNX/PyTorch, não testou câmera real e não mediu APCER/BPCER. Nenhuma correção de índice, limiar ou arquitetura é declarada concluída.


## Trabalho adicional realizado

- Extraída a conversão RGBA → BGR float32 NCHW [0,1] para função testável isoladamente.
- Criado `tests/pad-preprocessor.test.mjs`: cinco testes passaram localmente, incluindo 500 caixas determinísticas comparadas com transcrição independente de `CropImage._get_new_box`, casos de borda, validação de caixas e ordem/escala de canais.
- Criado `pad-output.js` para distinguir um vetor de probabilidades já normalizado de logits e evitar softmax duplicado; três testes adicionais passaram.
- O motor PAD agora mantém o resultado explicitamente inconclusivo enquanto o mapeamento das classes não for confirmado. A interface não apresenta mais a classe 1 como decisão de vivacidade.
- Criado `tests/pad_parity.py` para baixar os artefatos fixados, verificar os SHA-256 do checkpoint e do ONNX, instanciar o modelo oficial PyTorch e comparar logits/probabilidades e argmax em três tensores determinísticos.
- Criado workflow `.github/workflows/pad-parity.yml` para executar os testes de pré-processamento e paridade.

## Bloqueio para encerrar a Fase 1

O workflow de paridade ainda não foi executado. A branch de desenvolvimento é `poc/liveness-hibrido`, enquanto o GitHub Actions só registra esse workflow quando ele está disponível na branch padrão do repositório; não foi feita alteração na `main` para habilitá-lo. O ambiente de execução desta sessão também não tem acesso de rede para baixar os pesos/ONNX e não possui ONNX Runtime instalado.

Consequentemente, não existe ainda resultado numérico que autorize escolher entre classe 0 e classe 1, confirmar softmax do grafo, comparar o segundo modelo ou calibrar o PAD. A Etapa 1 continua aberta até esse teste rodar e passar.
