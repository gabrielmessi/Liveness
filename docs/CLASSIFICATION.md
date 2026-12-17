# Classificação experimental — Liveness

## Regra exibida na interface

A classificação temporal é calculada sobre uma janela de 8 inferências consecutivas. Em cada inferência, a classe prevista é o índice com maior valor após a interpretação da saída do modelo.

- **Classe 1 predominante:** pelo menos 6 das 8 previsões apontam para a classe 1, mapeada como real pela implementação upstream.
- **Classes 0/2 predominantes:** pelo menos 6 das 8 previsões apontam para uma classe diferente de 1.
- **Inconclusivo:** a janela ainda não contém 8 amostras ou nenhuma das duas condições anteriores foi atingida.

## Interpretação dos scores

O score exibido para a classe 1 é o valor do softmax (ou a probabilidade fornecida pelo modelo, se esse contrato vier a ser usado). Ele é **não calibrado** e não deve ser interpretado como probabilidade confiável de vivacidade. Não são aplicados cortes arbitrários de 80%, 60%, 40% ou 20%.

As classes 0 e 2 não recebem nomes de ataques individuais porque sua semântica não foi validada neste projeto. “Classes 0/2 predominantes” significa apenas que a saída vencedora não foi a classe 1; não prova fraude, foto, vídeo, máscara ou deepfake.

## Limitações

- As oito inferências de uma mesma janela são amostras temporais correlacionadas, não oito pessoas ou oito tentativas independentes.
- O limiar de 6/8 é uma regra operacional descritiva para estabilizar a interface, não um limiar de segurança validado.
- Nenhum estado libera registro de ponto ou decisão trabalhista.
- A validação com apresentações reais e ataques controlados, consentidos e documentados ainda é necessária.
