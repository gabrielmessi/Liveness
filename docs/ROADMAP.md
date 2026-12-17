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

### Fase 1 — Baseline MiniFASNet-V2: contrato e pré-processamento
- [x] Executar harness reproduzível de paridade numérica PyTorch/ONNX com tensores idênticos.
- [x] Resolver o índice e a semântica das três classes por paridade numérica (classe 1 = real).
- [x] Confirmar escala BGR [0,1], layout NCHW e dtype float32.
- [x] Confirmar geometricamente o recorte de expansão e testar a conversão do tensor; a equivalência de interpolação será avaliada com imagens na Fase 2.
- [ ] Comparar caixa MediaPipe com RetinaFace em amostras reais consentidas (transferido para Fase 2).
- [ ] Avaliar MiniFASNetV1SE e estratégia de fusão após medir a baseline em imagens reais (transferido para Fase 2).
- [x] Criar testes automatizados para geometria do recorte e conversão BGR/NCHW.

**Critério de saída atingido:** checkpoint e ONNX com hashes fixados; diferença máxima de `3.814697265625e-06` (tolerância `1e-4`) em três tensores; argmax coincidente; classe 1 confirmada como real; saída identificada como logits; pré-processamento BGR/NCHW [0,1] e geometria do crop cobertos por testes (8/8). A caixa MediaPipe versus RetinaFace e a interpolação precisam de avaliação com imagens reais e foram transferidas para a Fase 2, pois dependem de dados/capturas representativas. A variante V1SE será avaliada como melhoria posterior, sem bloquear a baseline individual.

### Fase 2 — Foto e replay
- [x] Definir protocolo consentido e matriz inicial em `docs/PHASE2_PROTOCOL.md`.
- [ ] Executar piloto consentido com pessoas adultas, foto impressa, foto em tela e replay.
- [ ] Variar telas, brilho, distância, ângulo, resolução e iluminação.
- [ ] Comparar caixa MediaPipe/RetinaFace e redimensionamento Canvas/OpenCV com capturas consentidas.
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

A Fase 1 (paridade numérica e contrato do MiniFASNet-V2) está concluída. A Fase 2 foi iniciada com o protocolo consentido documentado em `docs/PHASE2_PROTOCOL.md`; a coleta e a medição de desempenho ainda não começaram. A POC permanece experimental e isolada. Não integrar com Admin, Portaria ou Supabase nem liberar uso operacional nesta etapa.
