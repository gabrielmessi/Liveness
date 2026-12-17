# Roadmap — Liveness independente

## Regras de execução

- Trabalhar somente no repositório independente `gabrielmessi/Liveness`.
- Manter o desenvolvimento na branch `poc/liveness-hibrido`; não mesclar automaticamente em `main`.
- Não alterar Admin, Portaria, sistema de ponto ou Supabase nesta fase.
- A publicação da branch é uma POC pública de pesquisa, não uma liberação operacional.
- Não declarar metas atingidas sem resultados de teste reproduzíveis.

## Fases

### Fase 0 — Governança e documentação
- [x] Definir arquitetura em camadas.
- [x] Definir modelo de ameaças.
- [x] Padronizar nomenclatura e estados.
- [x] Documentar limites do navegador, privacidade e não uso operacional.
- [ ] Revisar licenças dos modelos, datasets e dependências.

### Fase 1 — Corrigir e validar a baseline PAD
- [x] Criar harness reproduzível de paridade numérica PyTorch/ONNX com tensores idênticos (execução CI ainda pendente).
- [ ] Resolver o índice e a semântica das três classes por paridade numérica.
- [x] Confirmar documentalmente escala BGR [0,1], layout NCHW e dtype float32; validar numericamente a saída do grafo ainda pendente.
- [ ] Comparar pré-processamento e interpolação com a referência.
- [ ] Comparar caixa MediaPipe com detector compatível com a referência.
- [ ] Executar benchmark do segundo modelo/checkpoint do pipeline original e avaliar estratégia de fusão.
- [x] Criar testes automatizados para geometria do recorte e conversão BGR/NCHW.

**Critério de saída:** mesma amostra e tensor produzem saídas equivalentes dentro de tolerância definida; mapeamento de classe documentado; pipeline de pré-processamento reproduzível. Ainda não atendido: o harness ONNX/PyTorch foi criado, mas não foi executado.

### Fase 2 — Foto e replay
- [ ] Montar protocolo consentido para foto impressa, foto em tela e replay.
- [ ] Variar telas, brilho, distância, ângulo, resolução e iluminação.
- [ ] Medir APCER por família e BPCER em conjunto genuíno separado.
- [ ] Avaliar generalização entre pessoas, sessões e dispositivos.

**Critério de saída:** resultados independentes publicados por família, com contagens e intervalos de confiança.

### Fase 3 — Desafios ativos e análise temporal
- [ ] Implementar desafios aleatórios com expiração e sequência verificável.
- [ ] Avaliar piscar, movimentos de cabeça e instruções alternativas.
- [ ] Testar ataques de replay contra desafios e evitar depender de um único gesto.
- [ ] Medir usabilidade, taxa de abandono e falsos bloqueios.
- [ ] Substituir votação arbitrária por agregação calibrada.

### Fase 4 — Máscaras e artefatos 3D
- [ ] Identificar datasets e modelos com licença compatível.
- [ ] Avaliar cobertura de máscara rígida, silicone e próteses parciais.
- [ ] Investigar sensores de profundidade quando disponíveis.
- [ ] Não emitir `MASK_ATTACK` antes de validação específica.

### Fase 5 — Deepfake e mídia sintética
- [ ] Avaliar detectores especializados e limitações de generalização.
- [ ] Testar conteúdo manipulado em diferentes codecs, resoluções e condições.
- [ ] Combinar sinais temporais e PAD sem assumir que um detector resolve todos os casos.
- [ ] Manter `DEEPFAKE_SUSPECTED` como sinal experimental até validação.

### Fase 6 — Integridade e injeção
- [ ] Mapear capacidades e limitações de Safari/iOS, Chrome/Android e desktop.
- [ ] Definir controles para origem e integridade da mídia por plataforma.
- [ ] Avaliar necessidade de componente nativo ou atestação confiável.
- [ ] Testar câmera virtual, substituição de stream e adulteração do cliente em ambiente controlado.
- [ ] Não alegar proteção absoluta em navegador comum.

### Fase 7 — Motor de decisão e auditoria
- [ ] Implementar contrato de classificação de `CLASSIFICATION.md`.
- [ ] Definir limites usando conjunto de calibração separado.
- [ ] Tratar discordância como inconclusiva e falha técnica como não aprovação.
- [ ] Produzir trilha técnica sem guardar imagens por padrão.
- [ ] Revisar privacidade, segurança, acessibilidade e recuperação de falhas.

### Fase 8 — Validação independente e eventual integração
- [ ] Testar em celulares, tablets e computadores reais.
- [ ] Reportar APCER por família, BPCER, inconclusivos, latência e intervalos de confiança.
- [ ] Fazer revisão independente de segurança e privacidade.
- [ ] Definir monitoramento, rollback e versionamento.
- [ ] Só então avaliar integração com outro sistema, mediante autorização explícita.

## Metas

A meta de projeto inicial documentada em `TARGET_96.md` é APCER ≤ 4% por família de ataque testada e BPCER ≤ 4%, com taxa de inconclusão publicada. Isso é um critério futuro de aceitação, não um resultado atual. A métrica agregada “96%” não substitui as métricas por classe.

## Estado atual

A POC permanece experimental. A prioridade imediata é concluir a Fase 1; não iniciar integração operacional enquanto a paridade, o mapeamento das classes e a baseline de falsos positivos não estiverem resolvidos.
