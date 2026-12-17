# POC Liveness Híbrido — Sistema de Ponto

Protótipo independente na branch `poc/liveness-hibrido`. Não altera os fluxos Admin/Portaria em produção.

**Ambiente público de testes:** https://liveness-5ie.pages.dev

A hospedagem publica automaticamente os commits desta branch.

> A publicação é uma POC experimental. Não usar para registrar ponto, autorizar acesso ou tomar decisões trabalhistas.

## O que existe

- Captura de câmera no navegador com consentimento explícito.
- MediaPipe Face Landmarker em modo vídeo.
- Visualização dos landmarks faciais e continuidade da captura.
- Desafio demonstrativo de piscar ou sorrir.
- MiniFASNet-V2 via ONNX Runtime Web, com download de revisão fixa e validação SHA-256.
- Pré-processamento facial BGR 80×80, tensor NCHW e análise temporal experimental.
- Interface responsiva para celular, tablet e desktop.
- Processamento local no navegador; as imagens não são enviadas ao servidor pelo código desta POC.

## Estado da integração PAD

A inferência ONNX está conectada ao fluxo de câmera. O modelo é carregado sob demanda e seu tamanho e SHA-256 são verificados antes da criação da sessão. A saída é agregada em uma janela de oito amostras; seis votos de classe 1 geram o estado visual “aparência real provável”. Outros resultados ficam como possível ataque ou inconclusivo.

**Esse estado é experimental e não libera registro de ponto.** A equivalência do artefato exportado, pré-processamento e mapeamento de classes ainda precisa ser confirmada com conjunto de referência. A model card da conversão descreve uma ordem de classes diferente do código oficial da Minivision; registramos essa divergência em `MODEL_CARD.md` e seguimos provisoriamente a convenção upstream (classe 1 = real), sem afirmar validação.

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

## Próximas etapas obrigatórias

1. Comparar a saída ONNX com o checkpoint original em imagens de referência rotuladas.
2. Validar o recorte e o pré-processamento com amostras genuínas e ataques consentidos.
3. Medir APCER/BPCER por espécie de ataque, dispositivo e iluminação.
4. Calibrar os limites usando conjunto de desenvolvimento separado do teste final.
5. Testar Safari iOS/iPadOS e Chrome Android, incluindo desempenho e consumo.
6. Avaliar ataques não cobertos pelo MiniFASNet, como câmera virtual, máscaras e injeção de vídeo.

Não usar para registrar ponto, autorizar acesso ou tomar decisões trabalhistas.
