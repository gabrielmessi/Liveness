# POC Liveness Híbrido — Sistema de Ponto

Protótipo independente na branch `poc/liveness-hibrido`. Não altera os fluxos Admin/Portaria em produção.

**Ambiente público de testes:** https://liveness-5ie.pages.dev

A hospedagem pode publicar automaticamente os commits desta branch.

> A publicação é uma POC experimental. Não usar para registrar ponto, autorizar acesso ou tomar decisões trabalhistas.

## Objetivo

Pesquisar uma validação de presença facial em camadas, capaz de identificar sinais de ataques de apresentação e de adulteração de mídia. A classificação é técnica e não determina intenção, identidade ou culpa.

## O que existe na POC

- Captura de câmera no navegador com consentimento explícito.
- MediaPipe Face Landmarker em modo vídeo.
- Visualização dos landmarks faciais e continuidade da captura.
- Desafio demonstrativo de piscar ou sorrir.
- MiniFASNet-V2 via ONNX Runtime Web, com download de revisão fixa e validação SHA-256.
- Pré-processamento facial BGR 80×80, tensor NCHW e análise temporal experimental.
- Exibição das três pontuações de saída do PAD, dimensões do recorte, prévia local 80×80, saídas brutas ONNX e estatísticas do tensor.
- Interface responsiva para celular, tablet e desktop.
- Processamento local no navegador; as imagens não são enviadas ou armazenadas pelo código desta POC.

## Documentação do projeto

- [Arquitetura proposta](docs/ARCHITECTURE.md): componentes, responsabilidades e fluxo de decisão.
- [Modelo de ameaças](docs/THREAT_MODEL.md): foto, replay, máscaras, deepfake, câmera virtual e injeção.
- [Contrato de classificação](docs/CLASSIFICATION.md): códigos internos, semântica e mensagens de interface.
- [Roadmap](docs/ROADMAP.md): fases, critérios de saída e limites de integração.
- [Auditoria da Fase 1](docs/PHASE1_AUDIT.md): achados confirmados, testes locais e pendências de paridade.
- [Protocolo de validação PAD](PAD_VALIDATION.md): paridade, recorte, matriz de testes e métricas.
- [Meta de qualidade](TARGET_96.md): critérios quantitativos de aceitação.

## Estado da integração PAD

O modelo é carregado sob demanda e seu tamanho e SHA-256 são verificados antes da criação da sessão. A geometria de expansão do recorte segue o método de referência da Minivision, mas a caixa facial ainda é derivada dos landmarks do MediaPipe, não do RetinaFace usado na implementação original.

O índice de classe real permanece provisório. O teste oficial da Minivision e a descrição do artefato ONNX apresentam interpretações conflitantes. A decisão exige paridade numérica entre o checkpoint PyTorch e o ONNX, com o mesmo tensor de entrada. A escala, a ordem de canais, a interpolação e a semântica da saída também precisam ser verificadas como um contrato único; não ajustar limiares ou índices com base em uma captura isolada.

A janela de oito amostras e o critério de seis votos são heurísticas experimentais. Scores não são probabilidades calibradas e não liberam registro de ponto.

## Escopo de ameaças planejado

1. Fotografia impressa e fotografia exibida em tela.
2. Vídeo gravado reproduzido em outra tela.
3. Máscaras, próteses e artefatos tridimensionais.
4. Deepfake, face swap e mídia sintética.
5. Câmera virtual, substituição e injeção de fluxo.
6. Condições legítimas de baixa qualidade que podem causar rejeição indevida.

A POC não afirma detectar todos esses ataques. Cada família exige modelo, protocolo e resultado de validação próprios. Em navegadores comuns, não há garantia universal de provar que o fluxo veio de uma câmera física.

## Como executar

Sirva esta pasta por HTTPS ou localhost. A permissão de câmera exige contexto seguro.

```bash
python -m http.server 4173
```

Acesse `http://localhost:4173` no mesmo dispositivo. Em celular, use hospedagem HTTPS.

## Dependências externas

- MediaPipe Tasks Vision 0.10.14 (CDN).
- ONNX Runtime Web 1.20.1 (CDN).
- MiniFASNet-V2 ONNX, revisão fixa documentada em `MODEL_CARD.md`.
- Modelo Face Landmarker oficial do MediaPipe (download em tempo de execução).

## Meta de qualidade

O alvo de projeto inicial é APCER ≤ 4% por família de ataque e BPCER ≤ 4%, medidos em teste independente, com taxa de inconclusão publicada. Isso não significa “96% de acurácia” e **a meta ainda não foi atingida nem medida**. Consulte `TARGET_96.md` para os critérios completos.

## Próximas etapas obrigatórias

1. Concluir paridade ONNX/PyTorch e resolver o índice de classe.
2. Validar pré-processamento, recorte e detector facial.
3. Avaliar a estratégia de múltiplos modelos da implementação de referência.
4. Testar pessoas genuínas e ataques consentidos, separados por pessoa, sessão e dispositivo.
5. Medir APCER/BPCER, inconclusivos e latência por cenário.
6. Testar Safari iOS/iPadOS, Chrome Android e desktop.
7. Avaliar separadamente máscaras, deepfake, câmera virtual e injeção.

Não usar para registrar ponto, autorizar acesso ou tomar decisões trabalhistas.
