# Meta de qualidade — alvo mínimo de 96%

Este documento define critérios de aceitação para a POC. **A meta ainda não foi atingida nem medida.** Não exibir “96% de eficiência” como resultado antes de concluir os testes.

## Métricas que precisam ser separadas

- **APCER**: proporção de ataques de apresentação classificados incorretamente como pessoa genuína. Meta inicial: no máximo 4% em cada família de ataque testada.
- **BPCER**: proporção de apresentações genuínas classificadas incorretamente como ataque. Meta inicial: no máximo 4%.
- **Taxa de inconclusivos**: registrar separadamente; não descartar inconclusivos para melhorar artificialmente a acurácia.
- **Latência**: medir tempo de inferência e tempo total de decisão em dispositivos reais.

A expressão “96% de acurácia” isolada não é suficiente: uma base desbalanceada pode produzir um número alto enquanto o sistema aceita fotos ou rejeita pessoas reais.

## Matriz de teste

Separar treino/calibração e teste final por pessoa, sessão e dispositivo. O conjunto final não pode ser usado para ajustar limiares.

Testar, no mínimo:
- Pessoas genuínas em diferentes tons de pele, idades adultas, óculos, iluminação, distâncias e câmeras.
- Foto impressa em papel comum e papel fotográfico.
- Foto estática exibida em diferentes telas.
- Vídeo reproduzido em telas de diferentes tamanhos e brilho.
- Variações de ângulo, movimento, foco, reflexo e baixa iluminação.
- Câmeras frontais de iOS/iPadOS e Android, além de navegadores diferentes.

Buscar pelo menos 1.000 amostras genuínas e 1.000 amostras por família de ataque, provenientes de várias pessoas, sessões e dispositivos. Reportar intervalos de confiança e resultados por cenário; não contar frames consecutivos do mesmo vídeo como amostras independentes.

## Critério de aprovação

A POC só poderá declarar que atingiu o alvo quando o teste final independente demonstrar simultaneamente:
1. APCER ≤ 4% em cada família de ataque incluída no escopo.
2. BPCER ≤ 4%.
3. Taxa de inconclusivos publicada e dentro do limite definido antes do teste.
4. Resultados reproduzíveis em mais de um modelo de aparelho.
5. Nenhuma falha de inicialização, ausência de rosto ou erro de processamento convertida em aprovação.

Os resultados devem incluir contagens absolutas, taxas, intervalos de confiança, versão do modelo, hash, configuração de pré-processamento e dispositivo.

## Avaliação da MiniFASNet atual

A MiniFASNet-V2 atual permanece apenas como baseline de pesquisa. Há uma avaliação independente publicada por um fork que relata APCER elevado para ataques de foto impressa e tela; isso não é uma medição desta POC, mas é um alerta suficiente para não presumir que ajustar o limiar fará o modelo atingir 96%.

Antes de investir em calibração, concluir:
- Paridade numérica entre o ONNX e o checkpoint PyTorch.
- Confirmação numérica de que o artefato ONNX e o checkpoint PyTorch recebem e interpretam o mesmo tensor; a documentação de ambos já indica BGR float32 [0,1].
- Comparação do recorte MediaPipe com um detector compatível com a referência.
- Benchmark independente de APCER/BPCER.

Se a baseline não cumprir os critérios, avaliar outro PAD com pesos e licença compatíveis com o uso pretendido, além de uma estratégia em camadas. Desafio de piscar/sorrir é somente um sinal adicional; não substitui PAD robusto nem protege contra injeção de câmera virtual.

## Segurança e privacidade

- Capturas de teste devem ser feitas com consentimento explícito.
- Não enviar frames ou recortes pessoais para serviços externos.
- Não armazenar imagens pessoais no repositório.
- A POC não deve autorizar registro de ponto, acesso ou decisões trabalhistas até passar por validação independente e revisão de segurança.
