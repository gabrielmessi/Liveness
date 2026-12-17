# Protocolo de validação do PAD

Não usar esta POC para registrar ponto ou liberar acesso antes de concluir os testes.

## Paridade ONNX/PyTorch

1. Usar o checkpoint original `2.7_80x80_MiniFASNetV2.pth` e o ONNX fixado em `MODEL_CARD.md`.
2. A implementação oficial Minivision aplica `ToTensor()` ao array BGR produzido por OpenCV. O `ToTensor` documenta conversão de [0,255] para float32 [0,1] por meio de `F.to_tensor`. Portanto, a divisão por 255 no pré-processamento atual é compatível com esse contrato de escala. Não remover essa divisão sem evidência numérica.
3. Confirmar separadamente a ordem de canais, dimensões, layout, tipo e escala. A entrada esperada do artefato ONNX está documentada como BGR float32 [1,3,80,80] em [0,1].
4. Preparar exatamente o mesmo recorte e tensor para PyTorch e ONNX. Comparar as três saídas brutas antes de qualquer pós-processamento.
5. Aplicar softmax uma única vez, e somente se a saída do grafo for logits. Verificar o grafo/artefato ONNX para determinar se já retorna probabilidades.
6. Repetir em amostras genuínas e de ataque. Registrar hashes, versões, diferenças numéricas, tolerância e índice de maior saída.

O teste oficial Minivision aplica softmax ao resultado do modelo e considera `argmax == 1` como rosto real. A model card do ONNX descreve uma ordem de classes que sugere índice 0 como live. Não alterar o índice com base em uma única captura de webcam. A paridade numérica deve resolver a divergência.

## Diferenças relevantes em relação à referência

- **Detector:** upstream usa RetinaFace; a POC usa os limites dos landmarks do MediaPipe. A caixa e o conteúdo do recorte podem divergir.
- **Proporção do frame:** o `test.py` upstream rejeita imagens cuja razão largura/altura não seja 3:4 (retrato). A POC solicita atualmente 1280×720 como dimensões ideais, proporção 16:9. Verificar a proporção real recebida e avaliar enquadramento compatível antes de calibrar.
- **Conjunto de modelos:** o `test.py` upstream percorre os modelos do diretório e soma as predições. A POC atual usa apenas um MiniFASNet-V2. O diretório de referência inclui também a variante `4_0_0_80x80_MiniFASNetV1SE`; verificar artefato, licença, conversão e equivalência antes de integrar.
- **Redimensionamento:** comparar o `canvas.drawImage` do navegador com o recorte/redimensionamento da implementação de referência. Não assumir equivalência pixel a pixel.
- **Pós-processamento:** confirmar se o ONNX retorna logits ou probabilidades para evitar softmax duplicado na apresentação dos scores.

## Recorte e tensor

- Conferir visualmente a caixa facial e o recorte.
- Comparar MediaPipe com detector de referência.
- Testar rostos centralizados, próximos às bordas, em diferentes distâncias e proporções.
- Confirmar BGR, 80×80, NCHW, float32 e escala [0,1].
- Comparar interpolação e arredondamento com o pipeline de referência.
- Usar a prévia 80×80, saídas brutas e estatísticas locais exibidas na página. Esses dados permanecem no navegador e não são enviados.

## Matriz mínima

| Cenário | Repetições sugeridas | Métricas |
|---|---:|---|
| Pessoa real, luz frontal | 10 por pessoa | Scores, votos, falso bloqueio |
| Pessoa real, pouca luz | 10 por pessoa | Scores, falso bloqueio |
| Pessoa real, óculos | 10 por pessoa | Scores, falso bloqueio |
| Foto impressa | 10 por cenário | Aceitação indevida |
| Foto em tela | 10 por cenário | Aceitação indevida |
| Vídeo em tela | 10 por cenário | Aceitação indevida |

Usar voluntários e consentimento explícito; não publicar imagens pessoais no repositório.

## Métricas e bloqueios

Calcular APCER e BPCER em conjunto de teste separado do conjunto de calibração, discriminando tipo de ataque, dispositivo, iluminação e distância. Falha do modelo, ausência de rosto, recorte inválido ou classe não confirmada devem resultar em inconclusivo. A heurística temporal não é autorização final.

## Estado atual

- [x] Hash e tamanho do modelo verificados no carregamento.
- [x] Geometria de expansão do recorte alinhada ao código de referência.
- [x] Escala BGR float32 [0,1] compatível com a documentação do `ToTensor` upstream e com a model card ONNX.
- [x] Exibição das três pontuações e dimensões do recorte.
- [x] Diagnóstico local do recorte 80×80, estatísticas do tensor e saídas brutas ONNX.
- [x] Testes automatizados: 500 caixas determinísticas comparadas com a geometria upstream, cenários de borda, caixas inválidas, conversão RGBA→BGR/NCHW e interpretação de logits/probabilidades (8/8 passaram localmente).
- [x] Harness reproduzível PyTorch/ONNX e workflow CI adicionados; execução do workflow ainda pendente.
- [ ] Paridade numérica ONNX/PyTorch (harness criado, execução pendente).
- [x] Implementar proteção contra softmax duplicado quando a saída já é um vetor de probabilidades; a semântica real do artefato segue aguardando paridade.
- [ ] Resolver mapeamento das classes por paridade.
- [ ] Comparar caixa MediaPipe com RetinaFace.
- [ ] Comparar enquadramento 16:9 atual com proporção 3:4 da referência.
- [ ] Avaliar segundo modelo e estratégia de fusão.
- [ ] Testes com pessoas reais em vários dispositivos e condições.
- [ ] Testes controlados de foto impressa e replay.
- [ ] APCER/BPCER e calibração independente.
- [ ] Testes Safari iOS/iPadOS e Chrome Android.
