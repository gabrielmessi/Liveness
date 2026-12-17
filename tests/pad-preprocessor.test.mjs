import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../pad-preprocessor.js", import.meta.url), "utf8");
const { calculatePadCrop, rgbaToBgrTensor } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);

// Transcrição independente de CropImage._get_new_box da Minivision.
function upstreamCrop(srcW, srcH, bbox, requestedScale = 2.7) {
  const [x, y, boxW, boxH] = bbox;
  const scale = Math.min((srcH - 1) / boxH, Math.min((srcW - 1) / boxW, requestedScale));
  const newWidth = boxW * scale;
  const newHeight = boxH * scale;
  const centerX = boxW / 2 + x;
  const centerY = boxH / 2 + y;
  let left = centerX - newWidth / 2;
  let top = centerY - newHeight / 2;
  let right = centerX + newWidth / 2;
  let bottom = centerY + newHeight / 2;

  if (left < 0) { right -= left; left = 0; }
  if (top < 0) { bottom -= top; top = 0; }
  if (right > srcW - 1) { left -= right - srcW + 1; right = srcW - 1; }
  if (bottom > srcH - 1) { top -= bottom - srcH + 1; bottom = srcH - 1; }

  return {
    x: Math.trunc(left),
    y: Math.trunc(top),
    width: Math.trunc(right) - Math.trunc(left) + 1,
    height: Math.trunc(bottom) - Math.trunc(top) + 1,
  };
}

test("crop reproduz exatamente a geometria upstream em casos de centro e bordas", () => {
  const cases = [
    [1280, 720, [500, 180, 280, 360]],
    [1280, 720, [0, 0, 120, 160]],
    [1280, 720, [1160, 560, 120, 150]],
    [720, 960, [280, 320, 160, 220]],
    [640, 480, [220, 100, 200, 280]],
    [320, 240, [0, 0, 300, 220]],
  ];
  for (const [w, h, bbox] of cases) {
    assert.deepEqual(calculatePadCrop(w, h, bbox), upstreamCrop(w, h, bbox));
  }
});

test("crop reproduz a referência em 500 caixas determinísticas", () => {
  let seed = 20261217;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let i = 0; i < 500; i++) {
    const w = 320 + Math.floor(random() * 1600);
    const h = 240 + Math.floor(random() * 1200);
    const bw = 12 + random() * Math.min(300, w - 1);
    const bh = 12 + random() * Math.min(360, h - 1);
    const x = random() * Math.max(1, w - bw);
    const y = random() * Math.max(1, h - bh);
    const bbox = [x, y, bw, bh];
    assert.deepEqual(calculatePadCrop(w, h, bbox), upstreamCrop(w, h, bbox), `caso ${i}`);
  }
});

test("crop rejeita caixas inválidas", () => {
  assert.throws(() => calculatePadCrop(1280, 720, [0, 0, 0, 20]));
  assert.throws(() => calculatePadCrop(1280, 720, [0, 0, 10, 20]));
  assert.throws(() => calculatePadCrop(0, 720, [10, 10, 40, 50]));
});

test("conversão RGBA para BGR NCHW mantém escala [0,1] e canais corretos", () => {
  const rgba = new Uint8ClampedArray([
    10, 20, 30, 255,
    100, 150, 200, 128,
  ]);
  const tensor = rgbaToBgrTensor(rgba);
  assert.equal(tensor.length, 6);
  const expected = [
    30 / 255, 200 / 255,
    20 / 255, 150 / 255,
    10 / 255, 100 / 255,
  ];
  tensor.forEach((value, index) => assert.ok(Math.abs(value - expected[index]) < 1e-7));
});

test("conversão RGBA rejeita buffers incompletos", () => {
  assert.throws(() => rgbaToBgrTensor(new Uint8Array([1, 2, 3])));
});
