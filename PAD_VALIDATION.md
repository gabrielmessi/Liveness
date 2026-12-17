# Protocolo de validação do PAD

Não usar esta POC para registrar ponto ou liberar acesso antes de concluir os testes.

## Paridade ONNX/PyTorch — concluída

1. Usar o checkpoint original `2.7_80x80_MiniFASNetV2.pth` e o ONNX fixado em `MODEL_CARD.md`.
2. A implementação oficial Minivision usa `src/data_io/transform.py` e `src/data_io/functional.py`, não o `ToTensor` do torchvision. Em `functional.py`, a divisão por 255 está explicitamente comentada e a função retorna `img.float()`. Portanto, os pixels permanecem em [0,255]. A entrada do V2 deve preservar essa escala.
3. Confirmar separadamente a ordem de canais, dimensões, layout, tipo e escala. A entrada de produção dos dois artefatos é BGR float32 [1,3,80,80] em [0,255].
4. Preparar exatamente o mesmo recorte e tensor para PyTorch e ONNX. Comparar as três saídas brutas antes de qualquer pós-processamento.
5. Aplicar softmax uma única vez após os logits. A paridade confirmou que este artefato ONNX retorna logits, não probabilidades.
6. Repetir em amostras genuínas e de ataque. Registrar hashes, versões, diferenças numéricas, tolerância e índice de maior saída.

O teste oficial Minivision aplica softmax aos logits e considera `argmax == 1` como rosto real. A paridade com o checkpoint PyTorch confirmou que o ONNX reproduz os mesmos logits: erro absoluto máximo `3.814697265625e-06` em três tensores determinísticos, com argmax coincidente em todos. Portanto, o índice 1 está confirmado para este artefato; a descrição de softmax e ordem de classes da model card publicada no repositório ONNX está incorreta.

## Diferenças relevantes em relação à referência

- **Detector:** upstream usa RetinaFace; a POC usa os limites dos landmarks do MediaPipe. A caixa e o conteúdo do recorte podem divergir.
- **Proporção do frame:** o `test.py` de demonstração impõe 3:4 para corresponder ao fluxo Android de referência. Isso é uma restrição do aplicativo de teste, não do grafo MiniFASNet, que recebe apenas o recorte 80×80. Não forçar 3:4 no navegador; validar as dimensões reais em cada dispositivo na Fase 2.
- **Conjunto de modelos:** o `test.py` upstream percorre os modelos do diretório e soma as predições. A POC atual usa apenas um MiniFASNet-V2. O diretório de referência inclui também a variante `4_0_0_80x80_MiniFASNetV1SE`; verificar artefato, licença, conversão e equivalência antes de integrar.
- **Redimensionamento:** comparar o `canvas.drawImage` do navegador com o recorte/redimensionamento da implementação de referência. Não assumir equivalência pixel a pixel.
- **Pós-processamento:** confirmado: ONNX retorna logits; o adaptador aplica softmax uma única vez.

## Recorte e tensor

- Conferir visualmente a caixa facial e o recorte.
- Comparar MediaPipe com detector de referência.
- Testar rostos centralizados, próximos às bordas, em diferentes distâncias e proporções.
- Confirmar BGR, 80×80, NCHW, float32 e escala [0,255] nos dois modelos.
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
- [x] Escala BGR float32 [0,255] compatível com a implementação efetiva do `ToTensor` upstream para V2 e com o pipeline Yakhyo para V1SE.
- [x] Exibição das três pontuações e dimensões do recorte.
- [x] Diagnóstico local do recorte 80×80, estatísticas do tensor e saídas brutas ONNX.
- [x] Testes automatizados: 500 caixas determinísticas comparadas com a geometria upstream, cenários de borda, caixas inválidas, conversão RGBA→BGR/NCHW e interpretação de logits/probabilidades (8/8 passaram localmente e no CI).
- [x] Harness reproduzível PyTorch/ONNX executado com sucesso no GitHub Actions #9.
- [x] Paridade numérica ONNX/PyTorch: erro máximo `3.814697265625e-06` em três fixtures, tolerância `1e-4`, argmax coincidente.
- [x] Confirmar que o ONNX retorna logits e aplicar softmax exatamente uma vez.
- [x] Resolver mapeamento das classes: classe 1 = real, conforme PyTorch e teste oficial Minivision.
- [ ] Comparar caixa MediaPipe com RetinaFace em amostras reais consentidas (Fase 2).
- [x] Esclarecer que 3:4 é uma restrição do app de teste Android, não do modelo; a compatibilidade por dispositivo será medida na Fase 2.
- [ ] Avaliar MiniFASNetV1SE e estratégia de fusão após baseline com dados reais (Fase 2).
- [ ] Testes com pessoas reais em vários dispositivos e condições.
- [ ] Testes controlados de foto impressa e replay.
- [ ] APCER/BPCER e calibração independente.
- [ ] Testes Safari iOS/iPadOS e Chrome Android.


## Ensemble de dois modelos — em validação

A implementação original soma as probabilidades de todos os modelos disponíveis. A POC passou a reproduzir essa estratégia com:

- MiniFASNet-V2, escala 2,7×, ONNX fixado por SHA-256.
- MiniFASNet-V1SE, escala 4,0×, ONNX fixado por SHA-256.
- Softmax aplicado uma vez por modelo; média das probabilidades para exibição (mesma classe vencedora da soma).
- Pontuações individuais de cada modelo expostas no diagnóstico local.

O CI agora também baixa os checkpoints PyTorch e os ONNX V1SE fixados por hash e compara as saídas brutas em três tensores determinísticos. Isso valida a conversão do artefato, não a eficácia em câmera real.

Ainda pendente: confirmar que a URL de distribuição do V1SE responde com CORS no navegador, executar o novo workflow, testar recortes e resultados em câmera real consentida, e comparar MediaPipe com RetinaFace. Não considerar o problema de classe 2 resolvido até o teste com sua captura mostrar resultados coerentes e até haver validação com amostras independentes.


## Correção de escala do MiniFASNet-V2 — 17/12/2026

A revisão do código-fonte oficial `src/data_io/functional.py` confirmou que o `ToTensor` customizado da Minivision comenta a divisão por 255 e retorna `img.float()`. A documentação genérica da classe descreve a faixa padrão [0,1], mas não corresponde ao código executado. O V2 estava sendo alimentado incorretamente com [0,1].

A configuração e o pré-processador foram corrigidos para preservar BGR float32 [0,255] nos dois modelos. Os testes de contrato verificam a configuração de V2 e V1SE e os testes numéricos PyTorch/ONNX usam os mesmos tensores determinísticos [0,255] para ambos. Isso valida escala e paridade do artefato, não eficácia em câmera real. A decisão PAD permanece experimental e inconclusiva quando houver divergência.
