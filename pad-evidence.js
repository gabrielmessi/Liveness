// Indicadores matemáticos descritivos para logits PAD. Não são probabilidades calibradas.
const LIVE_INDEX = 1;
const NON_LIVE = [0, 2];
const EVIDENCE_WINDOW_SIZE = 8;

function logSumExp(values) {
  const max = Math.max(...values);
  return max + Math.log(values.reduce((sum, value) => sum + Math.exp(value - max), 0));
}

export function calculateClassOneEvidence(logits) {
  if (!logits || logits.length !== 3 || Array.from(logits).some(value => !Number.isFinite(value))) {
    throw new Error("Evidência PAD inválida: três logits finitos são obrigatórios.");
  }
  const values = Array.from(logits);
  const evidence = values[LIVE_INDEX] - logSumExp(NON_LIVE.map(index => values[index]));
  const relativeSupport = evidence >= 0
    ? 1 / (1 + Math.exp(-evidence))
    : Math.exp(evidence) / (1 + Math.exp(evidence));
  return { logOdds: evidence, relativeSupport };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function summarizeEvidenceWindow(history) {
  if (!Array.isArray(history) || history.some(item =>
    !Number.isFinite(item?.v2) || !Number.isFinite(item?.v1se))) {
    throw new Error("Janela de evidências inválida.");
  }
  if (!history.length) return { samples: 0, models: null, agreement: null, verdict: "aguardando-amostras" };

  const summarizeModel = key => {
    const values = history.map(item => item[key]);
    const center = median(values);
    const mad = median(values.map(value => Math.abs(value - center)));
    return { medianLogOdds: center, madLogOdds: mad, direction: center > 0 ? "classe-1" : center < 0 ? "classes-0-2" : "neutro" };
  };
  const models = { v2: summarizeModel("v2"), v1se: summarizeModel("v1se") };
  const supportV2 = history.map(item => item.v2 >= 0 ? 1 / (1 + Math.exp(-item.v2)) : Math.exp(item.v2) / (1 + Math.exp(item.v2)));
  const supportV1SE = history.map(item => item.v1se >= 0 ? 1 / (1 + Math.exp(-item.v1se)) : Math.exp(item.v1se) / (1 + Math.exp(item.v1se)));
  const meanDifference = supportV2.reduce((sum, value, i) => sum + Math.abs(value - supportV1SE[i]), 0) / history.length;
  const agreement = 1 - meanDifference;
  const sameDirection = models.v2.direction === models.v1se.direction && models.v2.direction !== "neutro";
  const verdict = history.length < EVIDENCE_WINDOW_SIZE ? "coletando-amostras" :
    sameDirection ? "sinais-convergentes-experimentais" : "divergencia-entre-modelos";
  return { samples: history.length, models, agreement, meanDifference, verdict };
}
