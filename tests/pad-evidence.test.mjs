import test from "node:test";
import assert from "node:assert/strict";
import { calculateClassOneEvidence, summarizeEvidenceWindow } from "../pad-evidence.js";

test("evidência log-odds coincide com log da razão entre classe 1 e demais classes", () => {
  const logits = [-3.71466, -0.78804, 4.50370];
  const result = calculateClassOneEvidence(logits);
  const expected = logits[1] - Math.log(Math.exp(logits[0]) + Math.exp(logits[2]));
  assert.ok(Math.abs(result.logOdds - expected) < 1e-10);
  assert.ok(result.relativeSupport > 0 && result.relativeSupport < 1);
});

test("cálculo é estável para logits de grande magnitude", () => {
  const result = calculateClassOneEvidence([-10000, 10000, -9999]);
  assert.equal(result.relativeSupport, 1);
  assert.ok(Number.isFinite(result.logOdds));
});

test("rejeita logits inválidos", () => {
  assert.throws(() => calculateClassOneEvidence([1, 2]));
  assert.throws(() => calculateClassOneEvidence([1, NaN, 3]));
});

test("discordância entre V2 e V1SE é explicitada, sem média compensatória", () => {
  const result = summarizeEvidenceWindow([{ v2: -5, v1se: 7 }, { v2: -4.8, v1se: 6.9 }]);
  assert.equal(result.verdict, "divergencia-entre-modelos");
  assert.ok(result.agreement < 0.1);
});

test("mediana e MAD resumem estabilidade temporal", () => {
  const result = summarizeEvidenceWindow([
    { v2: 2, v1se: 3 }, { v2: 2.1, v1se: 3.1 }, { v2: 1.9, v1se: 2.9 }
  ]);
  assert.equal(result.verdict, "sinais-convergentes-experimentais");
  assert.ok(Math.abs(result.models.v2.medianLogOdds - 2) < 1e-10);
  assert.ok(Math.abs(result.models.v2.madLogOdds - 0.1) < 1e-10);
});
