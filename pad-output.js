// Interpreta a saída de um classificador de três classes sem aplicar softmax duas vezes.
export function interpretPadOutput(values) {
  if (!values || values.length !== 3 || Array.from(values).some(value => !Number.isFinite(value))) {
    throw new Error("Saída PAD inválida: eram esperados três valores finitos.");
  }
  const output = Array.from(values);
  const sum = output.reduce((total, value) => total + value, 0);
  const isProbabilityVector =
    output.every(value => value >= 0 && value <= 1) &&
    Math.abs(sum - 1) <= 1e-3;

  if (isProbabilityVector) {
    return { probabilities: output, outputKind: "probabilities" };
  }

  const max = Math.max(...output);
  const exponentials = output.map(value => Math.exp(value - max));
  const denominator = exponentials.reduce((total, value) => total + value, 0);
  if (!Number.isFinite(denominator) || denominator <= 0) {
    throw new Error("Não foi possível normalizar a saída PAD.");
  }
  return {
    probabilities: exponentials.map(value => value / denominator),
    outputKind: "logits",
  };
}
