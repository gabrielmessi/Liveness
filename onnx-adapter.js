// Carregamento resiliente do ONNX Runtime Web. O fallback clássico cobre navegadores/CDNs
// que bloqueiam a distribuição ESM; falhas não ficam cacheadas para permitir nova tentativa.
let ortModulePromise;
const ORT_VERSION = "1.20.1";
const WASM_PATH = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;

function loadClassicBundle(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => globalThis.ort?.InferenceSession
      ? resolve(globalThis.ort)
      : reject(new Error("O bundle clássico carregou, mas não expôs ort.InferenceSession."));
    script.onerror = () => reject(new Error("Falha ao baixar o bundle clássico: " + url));
    document.head.appendChild(script);
  });
}

export async function loadOnnxRuntime() {
  if (!ortModulePromise) {
    ortModulePromise = (async () => {
      let runtime = globalThis.ort?.InferenceSession ? globalThis.ort : null;
      const failures = [];

      if (!runtime) {
        try {
          const mod = await import(`https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/ort.min.mjs`);
          runtime = mod.default?.InferenceSession ? mod.default : mod;
        } catch (error) {
          failures.push("ESM jsDelivr: " + (error?.message || String(error)));
        }
      }

      if (!runtime?.InferenceSession) {
        try {
          runtime = await loadClassicBundle(`https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/${ORT_VERSION}/ort.min.js`);
        } catch (error) {
          failures.push("UMD cdnjs: " + (error?.message || String(error)));
        }
      }

      if (!runtime?.InferenceSession || !runtime?.Tensor) {
        throw new Error("ONNX Runtime Web não pôde ser carregado. " + failures.join(" | "));
      }

      runtime.env.wasm.wasmPaths = WASM_PATH;
      runtime.env.wasm.numThreads = 1;
      return runtime;
    })().catch(error => {
      ortModulePromise = null;
      throw error;
    });
  }
  return ortModulePromise;
}
