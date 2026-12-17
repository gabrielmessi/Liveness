// Carregamento isolado do ONNX Runtime Web via bundle oficial UMD.
let ortModulePromise;
export async function loadOnnxRuntime() {
  if (!ortModulePromise) {
    ortModulePromise = new Promise((resolve, reject) => {
      if (globalThis.ort?.InferenceSession) { resolve(globalThis.ort); return; }
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.js";
      script.async = true;
      script.onload = () => {
        if (!globalThis.ort?.InferenceSession) {
          reject(new Error("ONNX Runtime carregou sem expor a API esperada."));
          return;
        }
        globalThis.ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
        resolve(globalThis.ort);
      };
      script.onerror = () => reject(new Error("Falha ao carregar ONNX Runtime Web."));
      document.head.appendChild(script);
    });
  }
  return ortModulePromise;
}
