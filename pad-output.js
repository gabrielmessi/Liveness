// Contrato confirmado por paridade: o ONNX MiniFASNet-V2 fixado retorna logits.
export function interpretPadOutput(values, outputKind = "logits") {
  if (!values || values.length !== 3 || Array.from(values).some(value => !Number.isFinite(value))) {
    throw new Error("Saída PAD inválida: eram esperados três valores finitos.");
  }
  const output = Array.from(values);
  if (outputKind === "probabilities") {
    const sum = output.reduce((total, value) => total + value, 0);
    if (!output.every(value => value >= 0 && value <= 1) || Math.abs(sum - 1) > 1e-3) {
      throw new Error("O vetor declarado como probabilidades não está normalizado.");
    }
    return { probabilities: output, outputKind };
  }
  if (outputKind !== "logits") throw new Error("Contrato de saída PAD desconhecido.");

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
