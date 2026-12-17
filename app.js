import { FaceLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
import { loadOnnxRuntime } from "./onnx-adapter.js";

const $ = (id) => document.getElementById(id);
const video = $("video");
const canvas = $("overlay");
const ctx = canvas.getContext("2d");
let stream = null, landmarker = null, raf = 0, lastVideoTime = -1;
let framesWithFace = 0, lastFrameAt = 0, fpsFrames = 0, fpsStarted = 0;
let challenge = null, challengeDone = false, blinkStarted = false;
let previousBlink = 0;

function setText(id, value) { $(id).textContent = value; }
function setMessage(value) { $("cameraMessage").textContent = value; }
function resizeCanvas() {
  const w = video.videoWidth || 640, h = video.videoHeight || 480;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
function chooseChallenge() {
  challenge = Math.random() > .5 ? "blink" : "smile";
  challengeDone = false; blinkStarted = false; previousBlink = 0;
  setText("challengeTitle", challenge === "blink" ? "Piscar os olhos" : "Sorrir");
  setText("challengeText", challenge === "blink" ? "Pisque naturalmente uma vez." : "Faça um sorriso breve.");
  setText("challengeResult", "Aguardando ação");
}
function checkChallenge(result) {
  if (!challenge || challengeDone || !result.faceBlendshapes?.[0]) return;
  const categories = result.faceBlendshapes[0].categories;
  const score = (name) => categories.find(x => x.categoryName === name)?.score ?? 0;
  let progress = 0;
  if (challenge === "blink") {
    const blink = (score("eyeBlinkLeft") + score("eyeBlinkRight")) / 2;
    if (blink > .55) blinkStarted = true;
    if (blinkStarted && blink < .25) progress = 100;
  } else {
    progress = Math.min(100, Math.round(score("mouthSmileLeft") * 100));
    if (progress >= 65) progress = 100;
  }
  $("challengeProgress").style.width = progress + "%";
  if (progress === 100) {
    challengeDone = true;
    setText("challengeResult", "Ação detectada — desafio demonstrativo concluído");
    setMessage("Movimento detectado. Isso não comprova vivacidade contra ataques.");
  }
}

async function initLandmarker() {
  setText("faceResult", "Carregando modelo…");
  const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
  landmarker = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task", delegate: "GPU" },
    runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true
  });
  setText("faceResult", "Modelo pronto");
}
function drawLandmarks(result) {
  resizeCanvas(); ctx.clearRect(0,0,canvas.width,canvas.height);
  const points = result.faceLandmarks?.[0];
  if (!points) return;
  ctx.fillStyle = "#5ee0ff";
  for (let i=0;i<points.length;i+=3) {
    const p=points[i]; ctx.beginPath(); ctx.arc(p.x*canvas.width,p.y*canvas.height,1.25,0,Math.PI*2);ctx.fill();
  }
}
function loop() {
  if (!landmarker || video.readyState < 2) { raf=requestAnimationFrame(loop); return; }
  if (video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const now = performance.now();
    const result = landmarker.detectForVideo(video, now);
    const face = result.faceLandmarks?.[0];
    drawLandmarks(result);
    if (face) {
      framesWithFace++;
      setText("faceResult","Detectado");
      setText("landmarkResult",String(face.length));
      setText("stabilityResult",framesWithFace > 20 ? "Captura contínua" : "Analisando…");
      setMessage("Mantenha o rosto dentro da moldura.");
      checkChallenge(result);
    } else {
      framesWithFace=0;
      setText("faceResult","Não detectado");
      setText("landmarkResult","—");
      setText("stabilityResult","Sem rosto");
      setMessage("Posicione o rosto dentro da moldura.");
    }
    fpsFrames++;
    if (!fpsStarted) fpsStarted=now;
    if (now-fpsStarted>=1000) { setText("fpsResult",String(Math.round(fpsFrames*1000/(now-fpsStarted))));fpsFrames=0;fpsStarted=now; }
    lastFrameAt=now;
  }
  raf=requestAnimationFrame(loop);
}
async function start() {
  $("startBtn").disabled=true;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Câmera indisponível. Use HTTPS e permita o acesso à câmera.");
    stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:"user",width:{ideal:1280},height:{ideal:720}}});
    video.srcObject=stream;
    await video.play();
    await initLandmarker();
    chooseChallenge();
    $("stopBtn").disabled=false;
    setText("cameraState","Câmera ativa");
    setMessage("Centralize o rosto para iniciar a análise.");
    loop();
    try {
      await loadOnnxRuntime();
      setText("onnxState","Runtime carregado");
      setText("padState","Aguardando arquivo do modelo");
    } catch (e) {
      setText("onnxState","Indisponível");
      setText("padState","Não inicializado");
      console.warn("ONNX Runtime:",e);
    }
  } catch (error) {
    stop();
    setText("cameraState","Falha ao iniciar");
    setText("faceResult","Indisponível");
    setMessage(error.message || "Não foi possível iniciar a câmera.");
    $("startBtn").disabled=false;
  }
}
function stop() {
  cancelAnimationFrame(raf); raf=0;
  if (stream) stream.getTracks().forEach(t=>t.stop());
  stream=null; video.srcObject=null; ctx.clearRect(0,0,canvas.width,canvas.height);
  $("startBtn").disabled=false; $("stopBtn").disabled=true;
  setText("cameraState","Câmera desligada");
  setText("faceResult","Aguardando");setText("landmarkResult","—");setText("stabilityResult","—");setText("fpsResult","—");
  setText("challengeTitle","Aguardando câmera");setText("challengeText","Depois de detectar o rosto, será solicitado um desafio demonstrativo.");
  setText("challengeResult","Não iniciado");$("challengeProgress").style.width="0%";
  setMessage("A câmera será iniciada somente após sua autorização.");
  framesWithFace=0;challenge=null;challengeDone=false;fpsFrames=0;fpsStarted=0;
}
$("startBtn").addEventListener("click",start);
$("stopBtn").addEventListener("click",stop);
window.addEventListener("pagehide",stop);
