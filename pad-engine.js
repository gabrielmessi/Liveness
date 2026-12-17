import { loadOnnxRuntime } from "./onnx-adapter.js";
import { createPadTensor } from "./pad-preprocessor.js";
import { interpretPadOutput } from "./pad-output.js";

// Artefato e revisão imutáveis; tamanho e SHA-256 são verificados antes da inferência.
export const PAD_MODEL_URL = "https://huggingface.co/garciafido/minifasnet-v2-anti-spoofing-onnx/resolve/d29c87568ca9b5662da803b10f217c4db20b142b/minifasnet_v2.onnx";
export const PAD_MODEL_SHA256 = "d7b3cd9ba8a7ceb13baa8c4720902e27ca3112eff52f926c08804af6b6eecc7b";

// Convenção upstream: test.py da Minivision classifica argmax == 1 como real.
// A model card do ONNX descreve outra ordem; manter provisório até teste de paridade
// ONNX vs checkpoint PyTorch com as mesmas imagens e o mesmo tensor de entrada.
export const LIVE_CLASS_INDEX = 1;
const WINDOW_SIZE = 8;
const MIN_LIVE_VOTES = 6;

function hex(buffer) {
  return [...new Uint8Array(buffer)].map(v => v.toString(16).padStart(2, "0")).join("");
}
// A semântica das classes segue pendente até o teste PyTorch/ONNX.
const CLASS_MAPPING_VERIFIED = false;

export class PadEngine {
  constructor() { this.session = null; this.ort = null; this.history = []; }

  async initialize(onStatus = () => {}) {
    onStatus("Baixando MiniFASNet-V2…");
    const response = await fetch(PAD_MODEL_URL, { mode: "cors", cache: "force-cache" });
    if (!response.ok) throw new Error("Não foi possível baixar o modelo PAD (" + response.status + ").");
    const modelBytes = await response.arrayBuffer();
    if (modelBytes.byteLength !== 1744116) throw new Error("Tamanho do modelo inesperado; carregamento bloqueado.");
    const digest = hex(await crypto.subtle.digest("SHA-256", modelBytes));
    if (digest !== PAD_MODEL_SHA256) throw new Error("SHA-256 do modelo não confere; carregamento bloqueado.");

    onStatus("Inicializando ONNX Runtime…");
    this.ort = await loadOnnxRuntime();
    this.session = await this.ort.InferenceSession.create(modelBytes, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all"
    });
    if (!this.session.inputNames?.length || !this.session.outputNames?.length) {
      throw new Error("Contrato de entrada/saída ONNX inválido.");
    }
    onStatus("MiniFASNet-V2 carregado e verificado");
    return { input: this.session.inputNames[0], output: this.session.outputNames[0] };
  }

  async analyze(video, landmarks) {
    if (!this.session) throw new Error("Modelo PAD ainda não foi inicializado.");
    const prepared = createPadTensor(video, landmarks);
    const inputName = this.session.inputNames[0];
    const outputName = this.session.outputNames[0];
    const tensor = new this.ort.Tensor("float32", prepared.data, [1, 3, 80, 80]);
    const result = await this.session.run({ [inputName]: tensor });
    const output = result[outputName]?.data;
    if (!output || output.length !== 3 || [...output].some(v => !Number.isFinite(v))) {
      throw new Error("O modelo retornou uma saída inválida.");
    }

    const interpreted = interpretPadOutput(output);
    const probabilities = interpreted.probabilities;
    const predictedClass = probabilities.indexOf(Math.max(...probabilities));
    const liveScore = probabilities[LIVE_CLASS_INDEX];
    const frameLive = predictedClass === LIVE_CLASS_INDEX;
    this.history.push({ live: frameLive, score: liveScore });
    if (this.history.length > WINDOW_SIZE) this.history.shift();

    const votes = this.history.filter(item => item.live).length;
    const spoofVotes = this.history.length - votes;
    const meanLiveScore = this.history.reduce((sum, item) => sum + item.score, 0) / this.history.length;
    let verdict = "inconclusivo-mapeamento-pendente";
    if (CLASS_MAPPING_VERIFIED && this.history.length === WINDOW_SIZE) {
      if (votes >= MIN_LIVE_VOTES) verdict = "aparencia-real-provavel";
      else if (spoofVotes >= MIN_LIVE_VOTES) verdict = "possivel-ataque";
    }

    return {
      verdict, liveScore: meanLiveScore, frameLive, predictedClass,
      votes, spoofVotes, samples: this.history.length,
      probabilities, outputKind: interpreted.outputKind, crop: prepared.crop,
      rawOutputs: [...output],
      inputStats: prepared.inputStats,
      previewCanvas: prepared.previewCanvas,
      outputShape: [1, 3]
    };
  }

  reset() { this.history = []; }

  dispose() {
    this.reset();
    if (this.session) this.session.release();
    this.session = null;
  }
}
