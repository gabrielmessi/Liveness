# POC Liveness Híbrido — Sistema de Ponto

Protótipo independente na branch `poc/liveness-hibrido`. Não altera os fluxos Admin/Portaria em produção.

## O que existe nesta primeira entrega

- Captura de câmera no navegador com consentimento explícito.
- MediaPipe Face Landmarker em modo vídeo.
- Visualização dos landmarks faciais e contagem de continuidade da captura.
- Desafio demonstrativo de piscar ou sorrir, escolhido aleatoriamente.
- Adaptador inicial para carregar ONNX Runtime Web.
- Interface responsiva para celular, tablet e desktop.
- Captura processada localmente; nenhuma imagem é enviada ou persistida por esta POC.

## Limitações críticas

**Esta versão não implementa detecção PAD funcional e não autentica pessoas.**

- MediaPipe Face Landmarker detecta landmarks e blendshapes; não prova vivacidade.
- O desafio de piscar/sorrir é demonstrativo e pode ser reproduzido por vídeo.
- MiniFASNet ainda não foi integrado: falta selecionar e validar um artefato ONNX específico, confirmar licença dos pesos, pré-processamento, tamanho de entrada e classes de saída.
- Não há reconhecimento facial de identidade.
- Não há validação de localização, sessão, nonce ou backend.
- O resultado não pode autorizar registro de ponto nem fundamentar decisão trabalhista.

## Como executar

Sirva esta pasta por HTTPS ou localhost. A permissão de câmera exige contexto seguro.

Exemplo com Python:

```bash
cd poc-liveness
python -m http.server 4173
```

Acesse `http://localhost:4173` no mesmo dispositivo. Em celular, use hospedagem HTTPS para testar a câmera.

## Próximas etapas

1. Testar inicialização e estabilidade em Safari iOS/iPadOS e Chrome Android.
2. Selecionar um checkpoint MiniFASNet com licença e procedência verificadas.
3. Documentar pré-processamento e classes do modelo e integrar inferência ONNX.
4. Criar conjunto de testes controlado para foto impressa, tela e replay de vídeo, com consentimento.
5. Medir APCER/BPCER por dispositivo, iluminação e grupos demográficos.
6. Implementar comparação facial separada e validação confiável no backend.
7. Só então avaliar integração com o sistema de ponto.

## Dependências externas

- MediaPipe Tasks Vision 0.10.14 (CDN)
- ONNX Runtime Web 1.20.1 (CDN, carregado sob demanda)
- Modelo Face Landmarker oficial do MediaPipe (download em tempo de execução)

Verifique as licenças e versões antes de qualquer uso comercial ou implantação de produção.
