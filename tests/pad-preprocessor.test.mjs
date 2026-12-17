import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../pad-preprocessor.js", import.meta.url), "utf8");
const { calculatePadCrop, calculateYakhyoPadCrop, calculateLandmarkBounds, rgbaToBgrTensor } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);

function upstreamCrop(srcW, srcH, bbox, requestedScale = 2.7) {
  const [x, y, boxW, boxH] = bbox;
  const scale = Math.min((srcH - 1) / boxH, Math.min((srcW - 1) / boxW, requestedScale));
  const newWidth = boxW * scale, newHeight = boxH * scale;
  const centerX = boxW / 2 + x, centerY = boxH / 2 + y;
  let left = centerX - newWidth / 2, top = centerY - newHeight / 2;
  let right = centerX + newWidth / 2, bottom = centerY + newHeight / 2;
  if (left < 0) { right -= left; left = 0; }
  if (top < 0) { bottom -= top; top = 0; }
  if (right > srcW - 1) { left -= right - srcW + 1; right = srcW - 1; }
  if (bottom > srcH - 1) { top -= bottom - srcH + 1; bottom = srcH - 1; }
  return {
    x: Math.trunc(left), y: Math.trunc(top),
    width: Math.trunc(right) - Math.trunc(left) + 1,
    height: Math.trunc(bottom) - Math.trunc(top) + 1,
  };
}

test("crop reproduz geometria upstream para escalas 2.7 e 4.0", () => {
  const cases = [
    [1280, 720, [500, 180, 280, 360]],
    [1280, 720, [0, 0, 120, 160]],
    [1280, 720, [1160, 560, 120, 150]],
    [720, 960, [280, 320, 160, 220]],
    [640, 480, [220, 100, 200, 280]],
    [320, 240, [0, 0, 300, 220]],
  ];
  for (const scale of [2.7, 4.0]) {
    for (const [w, h, bbox] of cases) {
      assert.deepEqual(calculatePadCrop(w, h, bbox, scale), upstreamCrop(w, h, bbox, scale));
    }
  }
});

test("crop reproduz a referência em 500 caixas determinísticas para ambas as escalas", () => {
  let seed = 20261217;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0x100000000; };
  for (let i = 0; i < 500; i++) {
    const w = 320 + Math.floor(random() * 1600);
    const h = 240 + Math.floor(random() * 1200);
    const bw = 12 + random() * Math.min(300, w - 1);
    const bh = 12 + random() * Math.min(360, h - 1);
    const bbox = [random() * Math.max(1, w - bw), random() * Math.max(1, h - bh), bw, bh];
    for (const scale of [2.7, 4.0]) {
      assert.deepEqual(calculatePadCrop(w, h, bbox, scale), upstreamCrop(w, h, bbox, scale), `caso ${i}, escala ${scale}`);
    }
  }
});

test("crop rejeita caixas e escalas inválidas", () => {
  assert.throws(() => calculatePadCrop(1280, 720, [0, 0, 0, 20]));
  assert.throws(() => calculatePadCrop(1280, 720, [0, 0, 10, 20]));
  assert.throws(() => calculatePadCrop(0, 720, [10, 10, 40, 50]));
  assert.throws(() => calculatePadCrop(1280, 720, [10, 10, 40, 50], 0));
});

test("conversão RGBA para BGR NCHW preserva pixels em [0,255] e canais corretos", () => {
  const rgba = new Uint8ClampedArray([10, 20, 30, 255, 100, 150, 200, 128]);
  const tensor = rgbaToBgrTensor(rgba);
  const expected = [30, 200, 20, 150, 10, 100];
  assert.equal(tensor.length, 6);
  tensor.forEach((value, index) => assert.ok(Math.abs(value - expected[index]) < 1e-7));
});

test("conversão RGBA rejeita buffers incompletos", () => {
  assert.throws(() => rgbaToBgrTensor(new Uint8Array([1, 2, 3])));
});

test("crop V1SE reproduz o clamp da implementação ONNX de Yakhyo", () => {
  assert.deepEqual(
    calculateYakhyoPadCrop(640, 480, [0, 0, 120, 160], 4.0),
    { x: 0, y: 0, width: 240, height: 320 }
  );
});

test("tensor MiniFASNet preserva pixels BGR em [0,255] por padrão", () => {
  const rgba = new Uint8ClampedArray([10, 20, 30, 255]);
  const tensor = rgbaToBgrTensor(rgba, 1);
  assert.deepEqual([...tensor], [30, 20, 10]);
});


test("caixa facial derivada dos landmarks é calculada em pixels do frame", () => {
  const landmarks = [
    { x: 0.25, y: 0.20 },
    { x: 0.75, y: 0.80 },
    { x: 0.50, y: 0.45 },
  ];
  assert.deepEqual(calculateLandmarkBounds(landmarks, 1280, 720), {
    x: 320, y: 144, width: 640, height: 432
  });
});

test("caixa facial rejeita landmarks e dimensões inválidas", () => {
  assert.throws(() => calculateLandmarkBounds([], 1280, 720));
  assert.throws(() => calculateLandmarkBounds([{ x: NaN, y: 0.5 }], 1280, 720));
  assert.throws(() => calculateLandmarkBounds([{ x: 0.5, y: 0.5 }], 0, 720));
});


function yakhyoReferenceCrop(srcW, srcH, bbox, requestedScale = 2.7) {
  const [x, y, boxW, boxH] = bbox;
  const scale = Math.min((srcH - 1) / boxH, (srcW - 1) / boxW, requestedScale);
  const newW = boxW * scale, newH = boxH * scale;
  const centerX = x + boxW / 2, centerY = y + boxH / 2;
  const x1 = Math.max(0, Math.trunc(centerX - newW / 2));
  const y1 = Math.max(0, Math.trunc(centerY - newH / 2));
  const x2 = Math.min(srcW - 1, Math.trunc(centerX + newW / 2));
  const y2 = Math.min(srcH - 1, Math.trunc(centerY + newH / 2));
  return { x: x1, y: y1, width: x2 - x1 + 1, height: y2 - y1 + 1 };
}

test("crop V1SE reproduz Yakhyo em 500 caixas determinísticas nas escalas 2.7 e 4.0", () => {
  const edgeCases = [
    [1280, 720, [0, 0, 120, 160]],
    [1280, 720, [1160, 560, 120, 150]],
    [640, 480, [0, 160, 160, 160]],
    [640, 480, [480, 0, 160, 160]],
    [320, 240, [0, 0, 300, 220]],
  ];
  for (const scale of [2.7, 4.0]) {
    for (const [w, h, bbox] of edgeCases) {
      assert.deepEqual(
        calculateYakhyoPadCrop(w, h, bbox, scale),
        yakhyoReferenceCrop(w, h, bbox, scale)
      );
    }
  }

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
    const bbox = [
      random() * Math.max(1, w - bw),
      random() * Math.max(1, h - bh),
      bw,
      bh,
    ];
    for (const scale of [2.7, 4.0]) {
      assert.deepEqual(
        calculateYakhyoPadCrop(w, h, bbox, scale),
        yakhyoReferenceCrop(w, h, bbox, scale),
        `caso Yakhyo ${i}, escala ${scale}`
      );
    }
  }
});


test("ambos os modelos PAD declaram entrada BGR em [0,255]", () => {
  const engineSource = fs.readFileSync(new URL("../pad-engine.js", import.meta.url), "utf8");
  for (const modelId of ["MiniFASNet-V2", "MiniFASNet-V1SE"]) {
    const start = engineSource.indexOf('id: "' + modelId + '"');
    assert.notEqual(start, -1, modelId + " deve estar configurado");
    const modelConfig = engineSource.slice(start, engineSource.indexOf("},", start));
    assert.match(modelConfig, /inputRange: "0-255"/, modelId + " deve receber pixels sem divisão por 255");
  }
});
