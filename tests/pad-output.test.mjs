import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../pad-output.js", import.meta.url), "utf8");
const { interpretPadOutput } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);

test("interpreta os logits confirmados do ONNX e aplica softmax uma única vez", () => {
  const result = interpretPadOutput([-3.4480865, -0.70029813, 4.14927483]);
  assert.equal(result.outputKind, "logits");
  assert.ok(Math.abs(result.probabilities.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  assert.equal(result.probabilities.indexOf(Math.max(...result.probabilities)), 2);
});

test("aceita probabilidades somente quando o chamador declara esse contrato", () => {
  const values = [0.1, 0.7, 0.2];
  const result = interpretPadOutput(values, "probabilities");
  assert.equal(result.outputKind, "probabilities");
  assert.deepEqual(result.probabilities, values);
});

test("rejeita contrato de probabilidades inconsistente", () => {
  assert.throws(() => interpretPadOutput([0.1, 0.7, 0.7], "probabilities"));
});

test("rejeita saída ou contrato inválidos", () => {
  assert.throws(() => interpretPadOutput([1, 2]));
  assert.throws(() => interpretPadOutput([1, NaN, 3]));
  assert.throws(() => interpretPadOutput([1, 2, 3], "unknown"));
});

test("combina as probabilidades dos dois modelos pela média", async () => {
  const source = fs.readFileSync(new URL("../pad-output.js", import.meta.url), "utf8");
  const { averagePadProbabilities } = await import(
    "data:text/javascript;base64," + Buffer.from(source).toString("base64")
  );
  const combined = averagePadProbabilities([[0.1, 0.8, 0.1], [0.3, 0.6, 0.1]]);
  assert.deepEqual(combined, [0.2, 0.7, 0.1]);
});

test("rejeita ensemble com saídas ausentes ou não normalizadas", async () => {
  const source = fs.readFileSync(new URL("../pad-output.js", import.meta.url), "utf8");
  const { averagePadProbabilities } = await import(
    "data:text/javascript;base64," + Buffer.from(source).toString("base64")
  );
  assert.throws(() => averagePadProbabilities([[0.1, 0.8, 0.1]]));
  assert.throws(() => averagePadProbabilities([[0.1, 0.8, 0.1], [0.2, 0.2, 0.2]]));
});
