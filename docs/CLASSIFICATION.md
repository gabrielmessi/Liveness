# Contrato de classificação — Liveness

## Objetivo

Padronizar os resultados internos e as mensagens exibidas. Os códigos descrevem o estado técnico da tentativa; não atribuem intenção, culpa ou identidade à pessoa.

## Estados

| Código | Nome interno | Descrição | Ação sugerida |
|---|---|---|---|
| `LIVE` | Presença real provável | Evidências suficientes, dentro dos limites validados, para classificar a apresentação como genuína | Prosseguir apenas para a próxima etapa de validação; não equivale a identidade confirmada |
| `PRINT_ATTACK` | Possível fotografia | Evidências compatíveis com apresentação de foto impressa ou exibida | Solicitar nova captura; registrar suspeita técnica |
| `REPLAY_ATTACK` | Possível reprodução | Evidências compatíveis com vídeo ou replay em tela | Solicitar nova captura e aplicar política de segurança |
| `MASK_ATTACK` | Possível máscara/artefato 3D | Evidências compatíveis com máscara, prótese ou representação tridimensional | Marcar como suspeita, somente se houver modelo validado para esse escopo |
| `DEEPFAKE_SUSPECTED` | Manipulação facial suspeita | Sinais compatíveis com face swap, manipulação ou conteúdo sintético | Não afirmar deepfake sem detector validado; encaminhar como inconclusivo/suspeito |
| `INJECTION_SUSPECTED` | Fluxo de mídia suspeito | Sinais de substituição, adulteração ou origem de mídia incompatível | Bloquear a sessão conforme política; não alegar prova de câmera física |
| `INCONCLUSIVE` | Inconclusiva | Evidência conflitante, score próximo ao limite ou cobertura insuficiente | Orientar nova tentativa ou revisão |
| `QUALITY_FAILURE` | Falha de qualidade | Rosto ausente, múltiplos rostos, desfoque, iluminação ou enquadramento inadequados | Orientar correção e nova captura |
| `TECHNICAL_FAILURE` | Falha técnica | Câmera, modelo, runtime, tensor ou processamento indisponível/inválido | Não aprovar; permitir recuperação ou informar indisponibilidade |

## Regras semânticas

- `LIVE` significa apenas “presença real provável” dentro do escopo e da validação realizada. Não confirma quem é a pessoa.
- `PRINT_ATTACK`, `REPLAY_ATTACK`, `MASK_ATTACK`, `DEEPFAKE_SUSPECTED` e `INJECTION_SUSPECTED` são classificações de evidência/suspeita, não acusações.
- Se um modelo não foi validado para determinada família, não emitir o rótulo específico dessa família.
- Ausência de face, baixa qualidade, timeout, falha de carregamento e tensor inválido nunca devem virar ataque confirmado.
- Se fontes de evidência discordarem, usar `INCONCLUSIVE`.
- Falha técnica deve ser fail-closed: nunca aprovar por fallback.
- Desafios ativos são sinais complementares e não podem, isoladamente, mudar uma tentativa para `LIVE`.

## Mensagens sugeridas para a interface

| Estado | Mensagem |
|---|---|
| LIVE | “Presença facial validada. Continuando a verificação…” |
| PRINT_ATTACK | “Não foi possível validar a presença. Faça uma nova captura.” |
| REPLAY_ATTACK | “A captura apresentou sinais de reprodução. Tente novamente.” |
| MASK_ATTACK | “Não foi possível confirmar a presença facial. Tente novamente.” |
| DEEPFAKE_SUSPECTED | “A captura apresentou sinais de manipulação. Tente novamente.” |
| INJECTION_SUSPECTED | “A origem da captura não pôde ser validada.” |
| INCONCLUSIVE | “Não foi possível concluir a validação. Tente novamente em melhores condições.” |
| QUALITY_FAILURE | “Melhore a iluminação e posicione o rosto dentro da área indicada.” |
| TECHNICAL_FAILURE | “A validação está temporariamente indisponível. Tente novamente.” |

Mensagens específicas de ataque só devem ser exibidas quando a detecção correspondente tiver sido validada. Caso contrário, usar mensagem neutra de inconclusão.

## Estrutura de resultado sugerida

```ts
type LivenessStatus =
  | "LIVE"
  | "PRINT_ATTACK"
  | "REPLAY_ATTACK"
  | "MASK_ATTACK"
  | "DEEPFAKE_SUSPECTED"
  | "INJECTION_SUSPECTED"
  | "INCONCLUSIVE"
  | "QUALITY_FAILURE"
  | "TECHNICAL_FAILURE";

interface LivenessResult {
  status: LivenessStatus;
  reasonCodes: string[];
  modelVersions: Record<string, string>;
  scores?: Record<string, number>;
  quality?: {
    faceDetected: boolean;
    faceCount: number;
    usable: boolean;
  };
  durationMs: number;
  calibrated: boolean;
}
```

Os scores devem ser omitidos ou marcados como não calibrados até existir calibração e validação documentadas. Não registrar imagens ou embeddings neste objeto.
