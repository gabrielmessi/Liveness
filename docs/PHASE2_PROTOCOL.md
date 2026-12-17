# Fase 2 — Protocolo de foto e replay

**Status:** protocolo inicial; coleta ainda não iniciada.
**Escopo:** pesquisa controlada do MiniFASNet-V2 baseline, sem autenticação, registro de ponto ou integração operacional.

## 1. Regras de privacidade e segurança

- Obter consentimento explícito e voluntário antes de qualquer captura.
- Participantes devem ser adultos; não coletar dados de menores nesta POC.
- Explicar finalidade, cenários, duração, uso local e possibilidade de desistir.
- Não usar imagens de terceiros sem autorização.
- Não enviar frames, fotos, vídeos ou recortes faciais para GitHub, Supabase ou serviços externos.
- Não commitar imagens, vídeos, nomes, e-mails ou identificadores pessoais.
- Preferir executar a inferência no próprio dispositivo e registrar somente resultados técnicos anonimizados.
- Se for necessário guardar mídia para comparar pipelines, armazenar temporariamente em local controlado, com acesso restrito e prazo de exclusão acordado; não versionar no repositório.
- Não usar resultados desta POC para decisões trabalhistas, controle de jornada ou liberação de acesso.

## 2. Desenho experimental

Separar os testes em três famílias principais:

| Grupo | Apresentação | Resultado esperado |
|---|---|---|
| Genuíno | Pessoa voluntária diante da câmera física | Classe real |
| Foto impressa | Fotografia estática em papel, apresentada à câmera | Ataque |
| Foto em tela | Fotografia estática exibida em celular/tablet/monitor | Ataque |
| Replay | Vídeo pré-gravado de uma pessoa reproduzido em uma tela | Ataque |

Não confundir uma tentativa com um frame. Uma sessão de 8 frames consecutivos é uma única tentativa; os frames são correlacionados e não contam como oito amostras independentes.

## 3. Variáveis a registrar

Para cada tentativa, registrar apenas metadados não identificáveis:

- ID aleatório de participante e sessão, sem nome ou contato.
- Família: genuíno, foto impressa, foto em tela ou replay.
- Dispositivo e navegador (modelo genérico, sistema e versão).
- Câmera frontal/traseira, resolução real do stream e orientação.
- Condição de iluminação: frontal, lateral, baixa ou contraluz.
- Distância aproximada em faixas: perto, média ou longe.
- Ângulo: frontal, leve esquerda/direita, acima/abaixo.
- Meio de apresentação: papel ou tipo/tamanho de tela; brilho em faixa, quando aplicável.
- Resultado PAD por tentativa, três scores, classe prevista, votos e inconclusivo.
- Dimensão da caixa e do recorte; latência e erros.
- Versão/commit do código, SHA-256 do modelo e configuração de pré-processamento.

Não registrar características sensíveis ou tentar inferi-las.

## 4. Matriz inicial de execução

Começar com piloto pequeno para verificar o protocolo e corrigir falhas de captura; não usar o piloto para declarar desempenho.

Piloto sugerido:
- 3 ou mais voluntários adultos, cada um em sessões separadas.
- 5 tentativas genuínas por pessoa em luz frontal e 5 em condição desafiadora.
- 5 tentativas por cenário de foto impressa, foto em tela e replay.
- Repetir pelo menos em dois dispositivos/navegadores quando disponíveis.

Depois do piloto, ampliar a amostra. A meta de referência em `TARGET_96.md` é muito maior (pelo menos 1.000 tentativas genuínas e 1.000 por família de ataque), com separação por pessoa, sessão e dispositivo. Não alegar que um piloto pequeno demonstra segurança.

## 5. Comparação de pré-processamento

A principal hipótese técnica é que a caixa do MediaPipe e o redimensionamento Canvas diferem da referência RetinaFace + OpenCV/PIL.

Para cada captura consentida, comparar de forma local:
1. Caixa facial do MediaPipe.
2. Caixa facial RetinaFace, quando o detector de referência estiver disponível e licenciado.
3. Crop expandido e limites finais.
4. Imagem 80×80 enviada ao modelo.
5. Tensor BGR/NCHW [0,1].
6. Logits e classe prevista.

Não alterar escala, ordem de canais, classe ou limiar para fazer a saída parecer correta. Cada variante deve ter configuração identificada e comparação reproduzível.

## 6. Métricas

Calcular por tentativa independente:
- **APCER** por família de ataque: ataques classificados como genuínos / tentativas de ataque válidas.
- **BPCER**: tentativas genuínas classificadas como ataque / tentativas genuínas válidas.
- **Taxa de inconclusivos**, publicada separadamente.
- Latência mediana e percentil 95.
- Intervalos de confiança e contagens absolutas.

Separar participantes/sessões/dispositivos entre desenvolvimento, calibração e teste final. Não ajustar limiar no conjunto final. Reportar falhas técnicas e tentativas excluídas com justificativa; não removê-las silenciosamente.

## 7. Registro de resultados

Usar uma planilha local ou CSV sem dados biométricos. Cabeçalho recomendado:

```csv
trial_id,participant_code,session_code,group,attack_family,device_class,os_browser,camera_resolution,lighting,distance_band,angle,presentation_medium,model_sha256,git_commit,predicted_class,score_class_0,score_class_1,score_class_2,live_votes,total_votes,verdict,crop_width,crop_height,latency_ms,error_code,notes
```

Os códigos de participante e sessão devem ser aleatórios e não reversíveis a uma identidade. Não incluir caminho de arquivo pessoal nem imagem.

## 8. Critérios de conclusão da Fase 2

- [ ] Piloto consentido concluído e protocolo revisado.
- [ ] Capturas genuínas em mais de uma sessão e dispositivo.
- [ ] Foto impressa testada em cenários documentados.
- [ ] Foto em tela testada em diferentes telas/brilhos.
- [ ] Replay de vídeo testado em diferentes condições.
- [ ] Comparação MediaPipe/RetinaFace e Canvas/OpenCV documentada, quando tecnicamente disponível.
- [ ] APCER por família, BPCER, inconclusivos e latência calculados.
- [ ] Separação entre desenvolvimento, calibração e teste final demonstrada.
- [ ] Relatório reproduzível publicado sem mídia pessoal.

**A Fase 2 não aprova uso operacional.** Se a baseline falhar, documentar a limitação e avaliar outro modelo ou pipeline; não esconder falhas com ajustes de limiar.
