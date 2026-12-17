import { loadOnnxRuntime } from "./onnx-adapter.js";
import { createPadTensor } from "./pad-preprocessor.js";
import { interpretPadOutput } from "./pad-output.js";
import { PAD_WINDOW_SIZE, summarizePadWindow } from "./pad-classification.js";

export const PAD_MODELS = [
  {
    id: "MiniFASNet-V2",
    cropScale: 2.7,
    url: "https://huggingface.co/garciafido/minifasnet-v2-anti-spoofing-onnx/resolve/d29c87568ca9b5662da803b10f217c4db20b142b/minifasnet_v2.onnx",
    sha256: "d7b3cd9ba8a7ceb13baa8c4720902e27ca3112eff52f926c08804af6b6eecc7b",
    bytes: 1744116
  },
  {
    id: "MiniFASNet-V1SE",
    cropScale: 4.0,
    url: "https://github.com/yakhyo/face-anti-spoofing/releases/download/weights/MiniFASNetV1SE.onnx",
    sha256: "ebab7f90c7833fbccd46d3a555410e78d969db5438e169b6524be444862b3676",
    bytes: 1742335
  }
];

export const LIVE_CLASS_INDEX = 1;

function hex(buffer) {
  return [...new Uint8Array(buffer)].map(v => v.toString(16).padStart(2, "0")).join("");
}

async function loadVerifiedModel(ort, config, onStatus) {
  onStatus("Baixando " + config.id + "…");
  const response = await fetch(config.url, { mode: "cors", cache: "force-cache" });
  if (!response.ok) throw new Error("Não foi possível baixar " + config.id + " (" + response.status + ").");
  const modelBytes = await response.arrayBuffer();
  if (modelBytes.byteLength !== config.bytes) {
    throw new Error("Tamanho inesperado do artefato " + config.id + "; carregamento bloqueado.");
  }
  const digest = hex(await crypto.subtle.digest("SHA-256", modelBytes));
  if (digest !== config.sha256) throw new Error("SHA-256 de " + config.id + " não confere; carregamento bloqueado.");

  const session = await ort.InferenceSession.create(modelBytes, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all"
  });
  if (!session.inputNames?.length || !session.outputNames?.length) {
    session.release();
    throw new Error("Contrato ONNX inválido para " + config.id + ".");
  }
  return { ...config, session };
}

export class PadEngine {
  constructor() {
    this.models = [];
    this.ort = null;
    this.history = [];
  }

  async initialize(onStatus = () => {}) {
    onStatus("Inicializando ONNX Runtime…");
    this.ort = await loadOnnxRuntime();
    this.models = await Promise.all(PAD_MODELS.map(config => loadVerifiedModel(this.ort, config, onStatus)));
    onStatus("Dois modelos MiniFASNet carregados e verificados");
    return {
      input: this.models.map(model => model.session.inputNames[0]).join(" + "),
      output: this.models.map(model => model.session.outputNames[0]).join(" + "),
      models: this.models.map(model => model.id)
    };
  }

  async analyze(video, landmarks) {
    if (this.models.length !== PAD_MODELS.length) {
      throw new Error("Os dois modelos PAD ainda não foram inicializados.");
    }

    const modelResults = [];
    for (const model of this.models) {
      const prepared = createPadTensor(video, landmarks, model.cropScale);
      const inputName = model.session.inputNames[0];
      const outputName = model.session.outputNames[0];
      const tensor = new this.ort.Tensor("float32", prepared.data, [1, 3, 80, 80]);
      const result = await model.session.run({ [inputName]: tensor });
      const output = result[outputName]?.data;
      if (!output || output.length !== 3 || [...output].some(v => !Number.isFinite(v))) {
        throw new Error(model.id + " retornou uma saída inválida.");
      }
      const interpreted = interpretPadOutput(output, "logits");
      modelResults.push({
        id: model.id,
        cropScale: model.cropScale,
        crop: prepared.crop,
        probabilities: interpreted.probabilities,
        rawOutputs: [...output],
        inputStats: prepared.inputStats,
        previewCanvas: prepared.previewCanvas
      });
    }

    // A implementação de referência soma as probabilidades dos modelos.
    // A média mantém a mesma classe vencedora e facilita a leitura em percentuais.
    const probabilities = [0, 0, 0];
    for (const item of modelResults) {
      item.probabilities.forEach((value, index) => { probabilities[index] += value / modelResults.length; });
    }

    const predictedClass = probabilities.indexOf(Math.max(...probabilities));
    const liveScore = probabilities[LIVE_CLASS_INDEX];
    const frameLive = predictedClass === LIVE_CLASS_INDEX;
    this.history.push({ live: frameLive, score: liveScore });
    if (this.history.length > PAD_WINDOW_SIZE) this.history.shift();

    const temporal = summarizePadWindow(this.history);
    return {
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
      rawOutputs: modelResults.map(item => ({ id: item.id, values: item.rawOutputs })),
      modelProbabilities: modelResults.map(item => ({ id: item.id, values: item.probabilities })),
      inputStats: modelResults[0].inputStats,
      previewCanvas: modelResults[0].previewCanvas,
      outputShape: [1, 3]
    };
  }

  reset() { this.history = []; }

  dispose() {
    this.reset();
    for (const model of this.models) model.session.release();
    this.models = [];
    this.ort = null;
  }
}
