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
  const result = summarizeEvidenceWindow(Array.from({ length: 8 }, (_, i) => ({ v2: -5 + i * 0.01, v1se: 7 - i * 0.01 })));
  assert.equal(result.verdict, "divergencia-entre-modelos");
  assert.ok(result.agreement < 0.1);
});

test("mediana e MAD resumem estabilidade temporal", () => {
  const result = summarizeEvidenceWindow(Array.from({ length: 8 }, (_, i) => ({
    v2: 2 + (i % 2 ? 0.1 : -0.1), v1se: 3 + (i % 2 ? 0.1 : -0.1)
  })));
  assert.equal(result.verdict, "sinais-convergentes-experimentais");
  assert.ok(Math.abs(result.models.v2.medianLogOdds - 2) < 1e-10);
  assert.ok(Math.abs(result.models.v2.madLogOdds - 0.1) < 1e-10);
});

test("não apresenta convergência antes de completar oito amostras", () => {
  const result = summarizeEvidenceWindow([{ v2: 2, v1se: 3 }]);
  assert.equal(result.verdict, "coletando-amostras");
});
