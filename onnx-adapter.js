// Adaptador isolado para ONNX Runtime Web.
// O modelo MiniFASNet não é carregado nesta POC: precisamos validar o arquivo,
// licença, tamanho de entrada, normalização e mapeamento de classes antes da inferência.
let ortModule;
export async function loadOnnxRuntime() {
  if (!ortModule) {
    ortModule = await import("https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.js");
    ortModule.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
  }
  return ortModule;
}
export async function createPadSession(modelUrl) {
  if (!modelUrl) throw new Error("Informe um caminho de modelo PAD validado.");
  const ort = await loadOnnxRuntime();
  return ort.InferenceSession.create(modelUrl, { executionProviders: ["wasm"] });
}
