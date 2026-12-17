import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../pad-classification.js", import.meta.url), "utf8");
const { summarizePadWindow } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);

const sample = (live, score = live ? 0.8 : 0.1) => ({ live, score });

test("só classifica classe 1 predominante com pelo menos 6 de 8 previsões", () => {
  const result = summarizePadWindow([
    sample(true), sample(true), sample(true), sample(true),
    sample(true), sample(true), sample(false), sample(false),
  ]);
  assert.equal(result.verdict, "classe-1-predominante");
  assert.equal(result.votes, 6);
  assert.equal(result.nonLiveVotes, 2);
  assert.equal(result.samples, 8);
});

test("classifica classes 0/2 predominantes com pelo menos 6 de 8 previsões", () => {
  const result = summarizePadWindow([
    sample(false), sample(false), sample(false), sample(false),
    sample(false), sample(false), sample(true), sample(true),
  ]);
  assert.equal(result.verdict, "classes-0-2-predominantes");
});

test("mantém resultado inconclusivo quando nenhuma direção atinge 6 de 8", () => {
  const result = summarizePadWindow([
    sample(true), sample(true), sample(true), sample(true),
    sample(true), sample(false), sample(false), sample(false),
  ]);
  assert.equal(result.verdict, "inconclusivo");
});

test("não classifica antes de completar as 8 amostras", () => {
  const result = summarizePadWindow(Array.from({ length: 7 }, () => sample(true)));
  assert.equal(result.verdict, "inconclusivo");
});

test("calcula a média do score da classe 1 sem tratá-la como calibrada", () => {
  const result = summarizePadWindow([sample(true, 0.6), sample(false, 0.2)]);
  assert.equal(result.meanLiveScore, 0.4);
});
