# Arquitetura proposta — Liveness

## Objetivo e limites

A Liveness é um módulo independente de pesquisa para estimar se a captura contém uma apresentação facial genuína ou um possível ataque de apresentação. Ela não identifica a pessoa, não prova a identidade, não comprova por si só a origem física da câmera e não deve autorizar registro de ponto ou acesso enquanto não passar por validação independente.

A arquitetura é em camadas. Nenhum classificador, desafio comportamental ou sinal isolado é suficiente para aprovar uma sessão.

## Fluxo lógico

1. **Captura e qualidade**
   - Solicitar câmera somente após consentimento e ação explícita.
   - Verificar disponibilidade, dimensões, orientação, taxa de frames e estabilidade.
   - Detectar ausência de rosto, múltiplos rostos, desfoque, iluminação insuficiente e enquadramento inadequado.
   - Falhas de qualidade produzem novo pedido de captura, nunca um rótulo de fraude.

2. **Detecção e geometria facial**
   - MediaPipe Face Landmarker para landmarks, pose e acompanhamento temporal.
   - Registrar claramente a origem da caixa facial e a transformação aplicada.
   - Comparar a caixa derivada de landmarks com detectores compatíveis com os dados de treinamento do PAD.
   - Não presumir que dois detectores produzem recortes equivalentes.

3. **PAD passivo**
   - MiniFASNet-V2 como baseline experimental.
   - Avaliar a segunda arquitetura/checkpoint usada pelo pipeline de referência e outros modelos com licença compatível.
   - Validar cada artefato por origem, versão, licença, hash, formato de entrada e saída.
   - Fazer paridade numérica PyTorch/ONNX antes de interpretar índices de classe ou scores.
   - Tratar os scores como sinais não calibrados até avaliação estatística.

4. **Análise temporal**
   - Avaliar consistência entre frames, estabilidade de landmarks, pose e mudanças de aparência.
   - Evitar contar frames consecutivos de uma mesma sessão como observações independentes.
   - Janelas e regras de votação precisam ser calibradas em conjunto separado.

5. **Desafios ativos**
   - Desafios aleatórios e limitados no tempo, como piscar ou movimentos de cabeça.
   - Verificar a sequência temporal e a resposta solicitada.
   - Desafios são sinal complementar; não substituem PAD e podem ser simulados por ataques avançados.

6. **Sinais de integridade**
   - Verificar inconsistências observáveis no fluxo, permissões, origem da captura e comportamento da sessão.
   - Em navegadores, não declarar que a origem física da câmera foi criptograficamente comprovada.
   - Tratar câmera virtual, substituição de stream e injeção como ameaças que exigem controles específicos da plataforma e, quando necessário, um componente nativo confiável.

7. **Motor de decisão**
   - Combinar sinais independentes, qualidade, confiança, contexto e limites calibrados.
   - Aplicar política fail-closed para falhas técnicas: não aprovar quando o modelo não carregar, o tensor for inválido ou a captura não puder ser avaliada.
   - Distinguir possível ataque de inconclusão e de problema de qualidade.
   - Guardar motivos técnicos e versões para auditoria, sem armazenar imagens por padrão.

8. **Relatórios e validação**
   - Medir APCER por família de ataque, BPCER, taxa de inconclusão, latência e desempenho por dispositivo/cenário.
   - Manter conjunto de calibração separado do teste final.
   - Publicar limites, contagens, intervalos de confiança, versões e hashes.

## Componentes e responsabilidades

| Módulo | Responsabilidade | Não deve alegar |
|---|---|---|
| camera | Captura e qualidade do stream | Prova absoluta de câmera física |
| face | Face, landmarks, pose e geometria | Identidade confirmada |
| pad | Classificação de apresentação | Detecção universal de todos os ataques |
| temporal | Consistência entre frames | Independência estatística dos frames |
| challenges | Resposta a instruções | Prova suficiente de presença real |
| integrity | Sinais de adulteração e integridade | Bloqueio garantido de toda injeção |
| decision | Combinação de evidências | Certeza de fraude ou intenção |
| diagnostics | Métricas e trilha técnica | Probabilidade calibrada sem calibração |

## Privacidade e segurança

- Processar localmente sempre que possível.
- Não enviar frames, recortes ou embeddings faciais para serviços externos por padrão.
- Não versionar amostras biométricas, imagens pessoais ou vídeos de teste.
- Usar dados de teste consentidos e controlados, com retenção mínima.
- Não registrar imagens em logs; preferir métricas agregadas e identificadores de sessão não pessoais.
- Fixar versões e hashes de modelos e dependências.
- Documentar licenças e condições de uso de cada modelo/dataset antes de qualquer uso operacional.
- Não integrar ao sistema de ponto/Portaria antes de revisão técnica, privacidade, segurança e validação independente.
