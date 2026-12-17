# Modelo de ameaças — Liveness

## Escopo

Este documento define ameaças que a POC deve estudar. Os nomes indicam classes técnicas de ataque ou suspeita, não conclusões sobre intenção ou culpa de uma pessoa.

**Presentation Attack (PA):** apresentação de um artefato diante do sensor para tentar se passar por uma face ao vivo.

**Digital injection:** substituição ou adulteração do fluxo de mídia antes de ele chegar ao módulo de análise. Não é necessariamente um ataque de apresentação físico e pode ficar fora do alcance de um PAD convencional.

## Catálogo de ameaças

| ID | Ameaça | Exemplos | Sinais/controles a pesquisar | Limitações |
|---|---|---|---|---|
| PA-01 | Fotografia impressa | Papel comum, papel fotográfico, recorte | PAD de textura/reflexo, análise temporal, variação de pose | Impressão de alta qualidade pode reduzir sinais |
| PA-02 | Fotografia em tela | Celular, tablet, monitor | PAD, padrões de tela, reflexos e consistência temporal | Brilho, resolução e taxa de atualização variam |
| PA-03 | Replay de vídeo | Gravação facial reproduzida em uma tela | PAD, desafio ativo imprevisível, consistência de movimento | Vídeo interativo ou bem sincronizado pode enganar desafios simples |
| PA-04 | Máscara/prótese 3D | Máscara rígida, silicone, prótese parcial | PAD treinado para 3D, profundidade/sensores adicionais | Landmarks 2D não comprovam profundidade |
| PA-05 | Outros artefatos | Recortes, displays curvos ou artefatos compostos | Avaliação PAD por família e cenários desconhecidos | Ataques inéditos exigem teste específico |
| DG-01 | Deepfake/face swap | Rosto alterado em vídeo ou em tempo real | Detector de manipulação, consistência temporal e sinais multimodais | Detectores sofrem com generalização e evolução dos geradores |
| DG-02 | Vídeo sintético | Face inteiramente gerada ou animação facial | PAD e detectores de conteúdo sintético | Não há garantia de detectar todo conteúdo sintético |
| IN-01 | Câmera virtual | Webcam virtual ou stream selecionado por software | Políticas do dispositivo, sinais de origem e controles nativos | Navegador não oferece prova universal de câmera física |
| IN-02 | Injeção/substituição de stream | Stream alterado antes da análise | Integridade da aplicação e controles da plataforma | Código executado no cliente pode ser adulterado |
| IN-03 | Automação/adulteração do cliente | Modificação de JavaScript, chamadas ou estado local | Defesa no servidor, atestação quando disponível, revisão de sessão | Front-end público não é uma raiz de confiança |
| ENV-01 | Condições adversas legítimas | Baixa luz, foco ruim, reflexos, óculos, movimento | Módulo de qualidade e nova captura orientada | Não deve ser rotulado como fraude |

## Ator e objetivo

O modelo considera um agente que tenta fazer o sistema aceitar uma apresentação que não corresponde à presença facial genuína esperada, ou que tenta alterar o fluxo analisado. Também considera usuários legítimos em condições ambientais difíceis. O sistema não deve inferir intenção a partir de um score isolado.

## Princípios de mitigação

1. Separar ataques de apresentação físicos de adulteração/injeção digital.
2. Usar mais de uma fonte de evidência e testar correlação entre sinais.
3. Não tratar blink, sorriso ou movimento de cabeça como prova suficiente.
4. Não converter ausência de rosto, falha de modelo, timeout ou baixa qualidade em ataque confirmado.
5. Quando a evidência for insuficiente, retornar `INCONCLUSIVE` ou `QUALITY_FAILURE`.
6. Falha técnica não pode produzir aprovação.
7. Definir uma política explícita para cada ambiente de execução; navegador e aplicativo nativo têm capacidades diferentes.
8. Reavaliar o modelo de ameaças após novos ataques, modelos generativos e mudanças de plataforma.

## Resultado permitido

A saída deve descrever evidências técnicas: “possível fotografia”, “possível replay”, “sinal de fluxo suspeito” ou “inconclusivo”. Não usar “fraudador”, “fraude comprovada” ou equivalentes como resultado automático. Uma eventual apuração administrativa é externa ao classificador e exige evidências e processo próprios.

## Fora de escopo

- Reconhecimento ou confirmação de identidade.
- Decisão trabalhista, disciplinar ou de acesso.
- Garantia contra todos os ataques.
- Prova criptográfica de câmera física em navegador comum.
