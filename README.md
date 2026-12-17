# POC Liveness Híbrido — Sistema de Ponto

Protótipo independente na branch `poc/liveness-hibrido`. Não altera os fluxos Admin/Portaria em produção.

**Ambiente público de testes:** https://liveness-5ie.pages.dev

A hospedagem pode publicar automaticamente os commits desta branch.

> A publicação é uma POC experimental. Não usar para registrar ponto, autorizar acesso ou tomar decisões trabalhistas.

## O que existe

- Captura de câmera no navegador com consentimento explícito.
- MediaPipe Face Landmarker em modo vídeo.
- Visualização dos landmarks faciais e continuidade da captura.
- Desafio demonstrativo de piscar ou sorrir.
- MiniFASNet-V2 via ONNX Runtime Web, com download de revisão fixa e validação SHA-256.
- Pré-processamento facial BGR 80×80, tensor NCHW e análise temporal experimental.
- Exibição das três pontuações de saída do PAD, dimensões do recorte, prévia local 80×80, saídas brutas ONNX e estatísticas do tensor.
- Interface responsiva para celular, tablet e desktop.
- Processamento local no navegador; as imagens não são enviadas ou armazenadas pelo código desta POC.

## Estado da integração PAD

O modelo é carregado sob demanda e seu tamanho e SHA-256 são verificados antes da criação da sessão. O recorte agora segue a geometria de expansão proporcional e ajuste de bordas do `CropImage._get_new_box` da Minivision. A caixa de entrada, entretanto, continua vindo dos landmarks do MediaPipe, não do RetinaFace usado na implementação original.

A interface exibe as três pontuações para ajudar a diagnosticar o falso positivo. O índice 1 é mantido provisoriamente como classe real porque o `test.py` oficial da Minivision considera `argmax == 1` como real. A model card do arquivo ONNX descreve uma ordem conflitante (`[live, print-attack, replay-attack]`). **A equivalência do mapeamento precisa ser comprovada por paridade numérica entre o checkpoint PyTorch original e o ONNX, usando exatamente o mesmo tensor de entrada.**

A página também mostra um diagnóstico local do recorte 80×80, estatísticas do tensor e saídas brutas ONNX; esses dados permanecem no navegador. Há uma divergência adicional a resolver: a model card do ONNX pede valores [0,1], enquanto o `ToTensor()` do pipeline upstream, ao receber o array NumPy do OpenCV, mantém valores [0,255]. Não alterar a escala até concluir a paridade numérica.\n\nA janela de oito amostras e o critério de seis votos continuam experimentais. Os rótulos de classe na interface são explicitamente provisórios e não liberam registro de ponto.

## Como executar

Sirva esta pasta por HTTPS ou localhost. A permissão de câmera exige contexto seguro.

```bash
python -m http.server 4173
```

Acesse `http://localhost:4173` no mesmo dispositivo. Em celular, use hospedagem HTTPS.

## Dependências externas

- MediaPipe Tasks Vision 0.10.14 (CDN)
- ONNX Runtime Web 1.20.1 (CDN)
- MiniFASNet-V2 ONNX, revisão fixa documentada em `MODEL_CARD.md`
- Modelo Face Landmarker oficial do MediaPipe (download em tempo de execução)

## Meta de qualidade\n\nO alvo de projeto é APCER ≤ 4% por família de ataque e BPCER ≤ 4%, medidos separadamente em teste independente, para sustentar um objetivo mínimo de 96%. **Esse resultado ainda não foi atingido nem medido.** Os critérios e a matriz de teste estão em `TARGET_96.md`; o protocolo técnico está em `PAD_VALIDATION.md`.\n\n## Próximas etapas obrigatórias

1. Executar paridade ONNX/PyTorch com tensores idênticos e resolver definitivamente o índice da classe real.
2. Comparar o recorte baseado em landmarks com caixas produzidas pelo detector de referência.
3. Validar com usuários genuínos e ataques consentidos (foto impressa e replay em tela).
4. Medir APCER/BPCER por espécie de ataque, dispositivo e iluminação.
5. Calibrar os limites usando conjunto de desenvolvimento separado do teste final.
6. Testar Safari iOS/iPadOS e Chrome Android, incluindo desempenho e consumo.
7. Avaliar ataques não cobertos pelo MiniFASNet, como câmera virtual, máscaras e injeção de vídeo.

Não usar para registrar ponto, autorizar acesso ou tomar decisões trabalhistas.
