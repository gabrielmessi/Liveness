// Pré-processamento MiniFASNet-V2 2.7_80x80.
// Reproduz a geometria de CropImage._get_new_box da implementação Minivision.
// A caixa vem dos landmarks do MediaPipe; portanto, o detector ainda difere do upstream.
const INPUT_SIZE = 80;
const CROP_SCALE = 2.7;

export function rgbaToBgrTensor(rgba) {
  if (!rgba || rgba.length === 0 || rgba.length % 4 !== 0) {
    throw new Error("Buffer RGBA inválido para conversão PAD.");
  }
  const plane = rgba.length / 4;
  const tensor = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    const j = i * 4;
    tensor[i] = rgba[j + 2] / 255;
    tensor[plane + i] = rgba[j + 1] / 255;
    tensor[2 * plane + i] = rgba[j] / 255;
  }
  return tensor;
}

export function calculatePadCrop(frameW, frameH, bbox) {
  const [x, y, boxW, boxH] = bbox;
  if (![frameW, frameH, x, y, boxW, boxH].every(Number.isFinite) ||
      frameW < 2 || frameH < 2 || boxW < 12 || boxH < 12) {
    throw new Error("Caixa facial inválida para análise PAD.");
  }

  // Mesmo limite de escala e preservação da proporção usados no CropImage upstream.
  const scale = Math.min((frameH - 1) / boxH, (frameW - 1) / boxW, CROP_SCALE);
  const newWidth = boxW * scale;
  const newHeight = boxH * scale;
  const centerX = x + boxW / 2;
  const centerY = y + boxH / 2;
  let left = centerX - newWidth / 2;
  let top = centerY - newHeight / 2;
  let right = centerX + newWidth / 2;
  let bottom = centerY + newHeight / 2;

  // Desloca a caixa inteira para dentro do frame, como no código de referência.
  if (left < 0) { right -= left; left = 0; }
  if (top < 0) { bottom -= top; top = 0; }
  if (right > frameW - 1) { left -= right - frameW + 1; right = frameW - 1; }
  if (bottom > frameH - 1) { top -= bottom - frameH + 1; bottom = frameH - 1; }

  // O código Python converte os quatro limites para int (truncamento).
  left = Math.trunc(left);
  top = Math.trunc(top);
  right = Math.trunc(right);
  bottom = Math.trunc(bottom);
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

export function createPadTensor(video, landmarks) {
  if (!video || !landmarks?.length || video.videoWidth < 1 || video.videoHeight < 1) {
    throw new Error("Frame ou landmarks indisponíveis.");
  }

  const xs = landmarks.map(p => p.x * video.videoWidth);
  const ys = landmarks.map(p => p.y * video.videoHeight);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  const faceWidth = right - left, faceHeight = bottom - top;
  if (faceWidth < 12 || faceHeight < 12) throw new Error("Rosto pequeno demais para análise PAD.");

  const crop = calculatePadCrop(video.videoWidth, video.videoHeight, [
    left, top, faceWidth, faceHeight
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = INPUT_SIZE;
  canvas.height = INPUT_SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Não foi possível criar o canvas de pré-processamento.");
  context.drawImage(
    video,
    crop.x, crop.y, crop.width, crop.height,
    0, 0, INPUT_SIZE, INPUT_SIZE
  );
  const rgba = context.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data;

  // Equivalente ao ToTensor() do upstream: BGR HWC -> float32 NCHW em [0,1].
  const tensor = rgbaToBgrTensor(rgba);
  const plane = INPUT_SIZE * INPUT_SIZE;
  // Diagnóstico local: estatísticas do tensor e canvas do recorte exato enviado ao ONNX.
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
    range: "[0,1]"
  };
  return { data: tensor, crop, previewCanvas: canvas, inputStats };
}
