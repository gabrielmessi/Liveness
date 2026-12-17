// Pré-processamento MiniFASNet-V2 2.7_80x80.
// Usa a caixa facial do Face Landmarker, expande 2.7x e produz BGR NCHW [0,1].
const INPUT_SIZE = 80;
const CROP_SCALE = 2.7;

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

  // Crop quadrado centrado no rosto, com margem do modelo 2.7x.
  const frameW = video.videoWidth, frameH = video.videoHeight;
  const side = Math.min(Math.max(faceWidth, faceHeight) * CROP_SCALE, frameW, frameH);
  const cx = (left + right) / 2, cy = (top + bottom) / 2;
  const sx = Math.max(0, Math.min(frameW - side, cx - side / 2));
  const sy = Math.max(0, Math.min(frameH - side, cy - side / 2));

  const canvas = document.createElement("canvas");
  canvas.width = INPUT_SIZE;
  canvas.height = INPUT_SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(video, sx, sy, side, side, 0, 0, INPUT_SIZE, INPUT_SIZE);
  const rgba = context.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data;

  // O checkpoint foi treinado com ToTensor(): BGR convertido para float [0,1].
  const plane = INPUT_SIZE * INPUT_SIZE;
  const tensor = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    const j = i * 4;
    tensor[i] = rgba[j + 2] / 255;                 // B
    tensor[plane + i] = rgba[j + 1] / 255;         // G
    tensor[2 * plane + i] = rgba[j] / 255;         // R
  }
  return { data: tensor, crop: { x: Math.round(sx), y: Math.round(sy), size: Math.round(side) } };
}
