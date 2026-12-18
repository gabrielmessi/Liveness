import { loadOnnxRuntime } from "./onnx-adapter.js";
import { createPadTensor } from "./pad-preprocessor.js";
import { averagePadProbabilities, interpretPadOutput } from "./pad-output.js";
import { PAD_WINDOW_SIZE, summarizePadWindow } from "./pad-classification.js";
import { calculateClassOneEvidence, summarizeEvidenceWindow } from "./pad-evidence.js";

export const PAD_MODELS = [
  {
    id: "MiniFASNet-V2",
    cropScale: 2.7,
    cropMode: "minivision",
    inputRange: "0-255",
    url: "/models/minifasnet-v2.onnx",
    sha256: "d7b3cd9ba8a7ceb13baa8c4720902e27ca3112eff52f926c08804af6b6eecc7b",
    bytes: 1744116
  },
  {
    id: "MiniFASNet-V1SE",
    cropScale: 4.0,
    cropMode: "yakhyo",
    inputRange: "0-255",
    url: "/models/minifasnet-v1se.onnx",
    sha256: "ebab7f90c7833fbccd46d3a555410e78d969db5438e169b6524be444862b3676",
    bytes: 1742335
  }
];

export const LIVE_CLASS_INDEX = 1;

function hex(buffer) {
  return [...new Uint8Array(buffer)].map(v => v.toString(16).padStart(2, "0")).join("");
}

// Libera uma sessão ONNX sem deixar promessa rejeitada solta (release() é assíncrono).
function releaseSession(session) {
  try {
    const result = session?.release?.();
    if (result && typeof result.catch === "function") result.catch(() => {});
  } catch {}
}

async function loadVerifiedModel(ort, config, onStatus) {
  onStatus("Baixando " + config.id + "…");
  const modelUrl = new URL(config.url, import.meta.url).href;
  let response;
  try {
    response = await fetch(modelUrl, { mode: "cors", cache: "force-cache" });
  } catch (error) {
    throw new Error("Falha de rede/CORS ao baixar " + config.id + " em " + modelUrl + ". Detalhe do navegador: " + (error?.message || String(error)));
  }
  if (!response.ok) throw new Error("Download de " + config.id + " retornou HTTP " + response.status + " em " + modelUrl);
  let modelBytes;
  try {
    modelBytes = await response.arrayBuffer();
  } catch (error) {
    throw new Error("O download de " + config.id + " iniciou, mas o arquivo não pôde ser lido: " + (error?.message || String(error)));
  }
  if (modelBytes.byteLength !== config.bytes) {
    throw new Error("Tamanho inesperado do artefato " + config.id + "; carregamento bloqueado.");
  }
  const digest = hex(await crypto.subtle.digest("SHA-256", modelBytes));
  if (digest !== config.sha256) throw new Error("SHA-256 de " + config.id + " não confere; carregamento bloqueado.");

  let session;
  try {
    // "all" pode criar picos elevados de memória durante a otimização do grafo.
    // O modelo é pequeno, mas o pico temporário do otimizador WASM pode exceder
    // o limite de memória de navegadores móveis. "basic" preserva a inferência
    // ONNX e reduz esse pico; a execução permanece sequencial e em WASM.
    // enableCpuMemArena:false evita reservar um bloco grande de memória que o
    // Safari do iPad não devolve depois.
    session = await ort.InferenceSession.create(modelBytes, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "basic",
      executionMode: "sequential",
      enableCpuMemArena: false,
      enableMemPattern: false
    });
    modelBytes = null;
  } catch (error) {
    modelBytes = null;
    const detail = error?.message || String(error);
    const memoryFailure = error instanceof RangeError || /out of memory|memory access out of bounds|allocation failed/i.test(detail);
    throw new Error(memoryFailure
      ? "Memória insuficiente ao criar a sessão WASM de " + config.id + ". A inicialização foi interrompida sem liberar o PAD. Detalhe: " + detail
      : "Falha ao criar a sessão WASM de " + config.id + ". Verifique o carregamento do runtime e a compatibilidade do modelo. Detalhe: " + detail);
  }
  if (!session.inputNames?.length || !session.outputNames?.length) {
    releaseSession(session);
    throw new Error("Contrato ONNX inválido para " + config.id + ".");
  }
  return { ...config, session };
}

export class PadEngine {
  constructor() {
    this.models = [];
    this.ort = null;
    this.history = [];
    this.sampleSequence = 0;
    this.historyEpoch = 0;
    this.disposed = false;
  }

  async initialize(onStatus = () => {}) {
    this.disposed = false;
    onStatus("Inicializando ONNX Runtime…");
    try {
      this.ort = await loadOnnxRuntime();
    } catch (error) {
      throw new Error("Falha ao carregar o próprio ONNX Runtime Web: " + (error?.message || String(error)));
    }
    // Uma única thread: no Safari/iPad não há multithread real sem isolamento de
    // origem, e cada thread extra reserva memória. Precisa vir antes da 1ª sessão.
    try {
      const wasm = this.ort.env?.wasm;
      if (wasm) {
        wasm.numThreads = 1;
        wasm.proxy = false;
      }
    } catch {}
    onStatus("ONNX Runtime carregado; iniciando download dos modelos…");
    this.models = [];
    try {
      for (const config of PAD_MODELS) {
        const model = await loadVerifiedModel(this.ort, config, onStatus);
        this.models.push(model);
      }
    } catch (error) {
      // Se o segundo modelo falhar, libera a sessão já aberta do primeiro.
      // Nunca mantém um ensemble parcial disponível para classificação.
      for (const model of this.models) releaseSession(model.session);
      this.models = [];
      this.ort = null;
      throw error;
    }
    onStatus("Dois modelos MiniFASNet carregados e verificados");
    return {
      input: this.models.map(model => model.session.inputNames[0]).join(" + "),
      output: this.models.map(model => model.session.outputNames[0]).join(" + "),
      models: this.models.map(model => model.id)
    };
  }

  async analyze(video, landmarks) {
    if (this.disposed) return { ignored: true };
    if (this.models.length !== PAD_MODELS.length) {
      throw new Error("Os dois modelos PAD ainda não foram inicializados.");
    }

    const epoch = this.historyEpoch;
    const frameId = ++this.sampleSequence;
    const capturedAt = new Date().toISOString();
    const modelResults = [];
    for (const model of this.models) {
      if (this.disposed) return { ignored: true };
      const prepared = createPadTensor(video, landmarks, model.cropScale, { cropMode: model.cropMode, inputRange: model.inputRange });
      const inputName = model.session.inputNames[0];
      const outputName = model.session.outputNames[0];
      const tensor = new this.ort.Tensor("float32", prepared.data, [1, 3, 80, 80]);
      const result = await model.session.run({ [inputName]: tensor });
      if (this.disposed) return { ignored: true };
      const output = result[outputName]?.data;
      if (!output || output.length !== 3 || [...output].some(v => !Number.isFinite(v))) {
        throw new Error(model.id + " retornou uma saída inválida.");
      }
      const interpreted = interpretPadOutput(output, "logits");
      const heightScale = (video.videoHeight - 1) / prepared.faceBox.height;
      const widthScale = (video.videoWidth - 1) / prepared.faceBox.width;
      const effectiveScale = Math.min(heightScale, widthScale, model.cropScale);
      const cropLimitReason = effectiveScale < model.cropScale - 1e-3
        ? (heightScale <= widthScale ? "altura do frame" : "largura do frame")
        : "nenhum";
      modelResults.push({
        id: model.id,
        cropScale: model.cropScale,
        effectiveScale,
        cropLimitReason,
        faceHeightRatio: prepared.faceBox.height / video.videoHeight,
        crop: prepared.crop,
        faceBox: prepared.faceBox,
        sourceInfo: prepared.sourceInfo,
        probabilities: interpreted.probabilities,
        evidence: calculateClassOneEvidence(output),
        rawOutputs: [...output],
        inputStats: prepared.inputStats,
        previewCanvas: prepared.previewCanvas
      });
    }

    if (epoch !== this.historyEpoch) return { ignored: true };

    // A implementação de referência soma as probabilidades dos modelos.
    // A média mantém a mesma classe vencedora e facilita a leitura em percentuais.
    const probabilities = averagePadProbabilities(modelResults.map(item => item.probabilities));

    const predictedClass = probabilities.indexOf(Math.max(...probabilities));
    const liveScore = probabilities[LIVE_CLASS_INDEX];
    const frameLive = predictedClass === LIVE_CLASS_INDEX;
    this.history.push({
      frameId,
      capturedAt,
      live: frameLive,
      score: liveScore,
      v2: modelResults.find(item => item.id === "MiniFASNet-V2").evidence.logOdds,
      v1se: modelResults.find(item => item.id === "MiniFASNet-V1SE").evidence.logOdds,
      models: modelResults.map(item => ({
        id: item.id,
        logOdds: item.evidence.logOdds,
        relativeSupport: item.evidence.relativeSupport,
        rawOutputs: item.rawOutputs,
        crop: item.crop,
        faceBox: item.faceBox,
        requestedScale: item.cropScale,
        effectiveScale: item.effectiveScale,
        cropLimitReason: item.cropLimitReason,
        faceHeightRatio: item.faceHeightRatio
      }))
    });
    if (this.history.length > PAD_WINDOW_SIZE) this.history.shift();

    const temporal = summarizePadWindow(this.history);
    const evidenceTemporal = summarizeEvidenceWindow(this.history);
    return {
      frameId,
      capturedAt,
      verdict: temporal.verdict,
      liveScore: temporal.meanLiveScore,
      frameLive,
      predictedClass,
      votes: temporal.votes,
      spoofVotes: temporal.nonLiveVotes,
      samples: temporal.samples,
      probabilities,
      outputKind: "logits",
      crop: modelResults[0].crop,
      faceBox: modelResults[0].faceBox,
      sourceInfo: modelResults[0].sourceInfo,
      rawOutputs: modelResults.map(item => ({ id: item.id, values: item.rawOutputs })),
      modelProbabilities: modelResults.map(item => ({ id: item.id, values: item.probabilities })),
      modelEvidence: modelResults.map(item => ({ id: item.id, ...item.evidence })),
      evidenceTemporal,
      temporalSamples: this.history.map(sample => ({
        frameId: sample.frameId,
        capturedAt: sample.capturedAt,
        v2: sample.v2,
        v1se: sample.v1se,
        models: sample.models
      })),
      // Diagnósticos por modelo: V2 e V1SE usam BGR [0,255], conforme seus pipelines de referência.
      // Não resumir as entradas em um único indicador, pois isso oculta diferenças do pipeline.
      modelInputs: modelResults.map(item => ({
        id: item.id,
        crop: item.crop,
        faceBox: item.faceBox,
        sourceInfo: item.sourceInfo,
        inputStats: item.inputStats
      })),
      inputStats: modelResults[0].inputStats,
      previewCanvas: modelResults[0].previewCanvas,
      outputShape: [1, 3]
    };
  }

  reset() {
    this.history = [];
    this.historyEpoch++;
  }

  dispose() {
    this.disposed = true;
    this.reset();
    for (const model of this.models) releaseSession(model.session);
    this.models = [];
    this.ort = null;
  }
}
