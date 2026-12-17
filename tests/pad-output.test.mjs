import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../pad-output.js", import.meta.url), "utf8");
const { interpretPadOutput } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);

test("mantém probabilidades ONNX sem aplicar softmax novamente", () => {
  const values = [0.1, 0.7, 0.2];
  const result = interpretPadOutput(values);
  assert.equal(result.outputKind, "probabilities");
  assert.deepEqual(result.probabilities, values);
});

test("aplica softmax a logits e retorna distribuição normalizada", () => {
  const result = interpretPadOutput([1, 2, 3]);
  assert.equal(result.outputKind, "logits");
  assert.ok(Math.abs(result.probabilities.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  assert.ok(result.probabilities[2] > result.probabilities[1]);
  assert.ok(result.probabilities[1] > result.probabilities[0]);
});

test("rejeita saídas inválidas", () => {
  assert.throws(() => interpretPadOutput([1, 2]));
  assert.throws(() => interpretPadOutput([1, NaN, 3]));
});
