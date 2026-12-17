// Pré-processamento MiniFASNet: BGR float32 NCHW [0,255] conforme os pipelines upstream.
const INPUT_SIZE = 80;
const DEFAULT_CROP_SCALE = 2.7;

export function rgbaToBgrTensor(rgba, pixelScale = 1) {
  if (!rgba || rgba.length === 0 || rgba.length % 4 !== 0) {
    throw new Error("Buffer RGBA inválido para conversão PAD.");
  }
  const plane = rgba.length / 4;
  const tensor = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    const j = i * 4;
    tensor[i] = rgba[j + 2] * pixelScale;
    tensor[plane + i] = rgba[j + 1] * pixelScale;
    tensor[2 * plane + i] = rgba[j] * pixelScale;
  }
  return tensor;
}

export function calculatePadCrop(frameW, frameH, bbox, cropScale = DEFAULT_CROP_SCALE) {
  const [x, y, boxW, boxH] = bbox;
  if (![frameW, frameH, x, y, boxW, boxH, cropScale].every(Number.isFinite) ||
      frameW < 2 || frameH < 2 || boxW < 12 || boxH < 12 || cropScale <= 0) {
    throw new Error("Caixa facial ou escala inválida para análise PAD.");
  }

  const scale = Math.min((frameH - 1) / boxH, (frameW - 1) / boxW, cropScale);
  const newWidth = boxW * scale;
  const newHeight = boxH * scale;
  const centerX = x + boxW / 2;
  const centerY = y + boxH / 2;
  let left = centerX - newWidth / 2;
  let top = centerY - newHeight / 2;
  let right = centerX + newWidth / 2;
  let bottom = centerY + newHeight / 2;

  if (left < 0) { right -= left; left = 0; }
  if (top < 0) { bottom -= top; top = 0; }
  if (right > frameW - 1) { left -= right - frameW + 1; right = frameW - 1; }
  if (bottom > frameH - 1) { top -= bottom - frameH + 1; bottom = frameH - 1; }

  left = Math.trunc(left);
  top = Math.trunc(top);
  right = Math.trunc(right);
  bottom = Math.trunc(bottom);
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

export function calculateYakhyoPadCrop(frameW, frameH, bbox, cropScale = DEFAULT_CROP_SCALE) {
  const [x, y, boxW, boxH] = bbox;
  if (![frameW, frameH, x, y, boxW, boxH, cropScale].every(Number.isFinite) ||
      frameW < 2 || frameH < 2 || boxW < 12 || boxH < 12 || cropScale <= 0) {
    throw new Error("Caixa facial ou escala inválida para análise PAD.");
  }
  const scale = Math.min((frameH - 1) / boxH, (frameW - 1) / boxW, cropScale);
  const width = boxW * scale, height = boxH * scale;
  const centerX = x + boxW / 2, centerY = y + boxH / 2;
  const left = Math.max(0, Math.trunc(centerX - width / 2));
  const top = Math.max(0, Math.trunc(centerY - height / 2));
  const right = Math.min(frameW - 1, Math.trunc(centerX + width / 2));
  const bottom = Math.min(frameH - 1, Math.trunc(centerY + height / 2));
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

export function calculateLandmarkBounds(landmarks, frameW, frameH) {
  if (!Array.isArray(landmarks) || !landmarks.length ||
      !Number.isFinite(frameW) || !Number.isFinite(frameH) || frameW < 1 || frameH < 1) {
    throw new Error("Landmarks ou dimensões inválidas para caixa facial.");
  }
  const xs = landmarks.map(p => p.x * frameW);
  const ys = landmarks.map(p => p.y * frameH);
  if ([...xs, ...ys].some(value => !Number.isFinite(value))) {
    throw new Error("Landmarks contêm coordenadas inválidas.");
  }
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function createPadTensor(video, landmarks, cropScale = DEFAULT_CROP_SCALE, options = {}) {
  if (!video || !landmarks?.length || video.videoWidth < 1 || video.videoHeight < 1) {
    throw new Error("Frame ou landmarks indisponíveis.");
  }

  const faceBox = calculateLandmarkBounds(landmarks, video.videoWidth, video.videoHeight);
  const { x: left, y: top, width: faceWidth, height: faceHeight } = faceBox;
  if (faceWidth < 12 || faceHeight < 12) throw new Error("Rosto pequeno demais para análise PAD.");

  const cropFn = options.cropMode === "yakhyo" ? calculateYakhyoPadCrop : calculatePadCrop;
  const crop = cropFn(video.videoWidth, video.videoHeight,
    [left, top, faceWidth, faceHeight], cropScale);

  const canvas = document.createElement("canvas");
  canvas.width = INPUT_SIZE;
  canvas.height = INPUT_SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Não foi possível criar o canvas de pré-processamento.");
  context.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, INPUT_SIZE, INPUT_SIZE);
  const rgba = context.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data;
  const inputRange = options.inputRange ?? "0-255";
  if (inputRange !== "0-255") throw new Error("Faixa de entrada PAD inválida: os modelos integrados exigem pixels BGR em [0,255].");
  const tensor = rgbaToBgrTensor(rgba, 1);

  let min = Infinity, max = -Infinity, sum = 0;
  for (let i = 0; i < tensor.length; i++) {
    const value = tensor[i];
    if (value < min) min = value;
    if (value > max) max = value;
    sum += value;
  }
  const inputStats = {
    min, max, mean: sum / tensor.length,
    shape: [1, 3, INPUT_SIZE, INPUT_SIZE],
    layout: "BGR/NCHW",
    range: "[0,255]"
  };
  return {
    data: tensor, crop, previewCanvas: canvas, inputStats, faceBox,
    sourceInfo: {
      width: video.videoWidth,
      height: video.videoHeight,
      aspectRatio: video.videoWidth / video.videoHeight
    }
  };
}
