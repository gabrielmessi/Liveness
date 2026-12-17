# Protocolo de validação do PAD

Não usar esta POC para registrar ponto ou liberar acesso antes de concluir os testes.

## Paridade ONNX/PyTorch

1. Usar o checkpoint original `2.7_80x80_MiniFASNetV2.pth` e o ONNX fixado em `MODEL_CARD.md`.
2. Confirmar o contrato de entrada antes de preparar o tensor. Há uma divergência documentada: a model card do ONNX especifica BGR float32 em [0,1], enquanto o teste upstream chama `cv2.imread()` (array NumPy BGR) e o `ToTensor()` upstream retorna `img.float()` sem dividir por 255.
3. Preparar o mesmo recorte e o mesmo tensor para os dois runtimes, testando separadamente [0,1] e [0,255] apenas como experimento de diagnóstico, sem escolher o vencedor por uma captura isolada.
4. Comparar as três saídas brutas antes do softmax. Aplicar softmax uma única vez somente se a saída do grafo forem logits.
5. Repetir com amostras genuínas e de ataque. Registrar hashes, versões, diferenças numéricas e índice de maior saída.

O teste oficial Minivision usa índice 1 como real; a model card do ONNX sugere índice 0. Não alterar o índice com base em uma única captura de webcam. A paridade numérica deve resolver a divergência.

## Recorte

- Conferir visualmente caixa facial e recorte.
- Comparar MediaPipe com detector de referência.
- Testar rostos centralizados, próximos às bordas, em diferentes distâncias e proporções.
- Confirmar BGR, 80×80, NCHW, float32 e a escala efetivamente esperada pelo artefato ONNX.
- Comparar interpolação do canvas do navegador com `cv2.resize`/PIL usada na referência; não assumir equivalência pixel a pixel.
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
- [x] Exibição das três pontuações e dimensões do recorte.
- [x] Diagnóstico local do recorte 80×80, estatísticas do tensor e saídas brutas ONNX.
- [ ] Resolver divergência de escala entre model card ONNX e pipeline upstream.
- [ ] Paridade numérica ONNX/PyTorch.
- [ ] Testes com pessoas reais em vários dispositivos e condições.
- [ ] Testes controlados de foto impressa e replay.
- [ ] APCER/BPCER e calibração independente.
- [ ] Testes Safari iOS/iPadOS e Chrome Android.
