// POC independente — branch poc/liveness-hibrido.
import { FaceLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
import { PadEngine } from "./pad-engine.js";

const $ = (id) => document.getElementById(id);
const video = $("video");
const canvas = $("overlay");
const ctx = canvas.getContext("2d");
let stream = null, landmarker = null, raf = 0, lastVideoTime = -1;
let framesWithFace = 0, fpsFrames = 0, fpsStarted = 0;
let challenge = null, challengeDone = false, blinkStarted = false;
let padEngine = null, padAvailable = false, padFailed = false;
let lastPadAt = 0, padBusy = false;
let padAttemptNumber = 0;

function setText(id, value) { const el = $(id); if (el) el.textContent = value; }
function setMessage(value) { $("cameraMessage").textContent = value; }
function resizeCanvas() {
  const w = video.videoWidth || 640, h = video.videoHeight || 480;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
function chooseChallenge() {
  challenge = Math.random() > .5 ? "blink" : "smile";
  challengeDone = false; blinkStarted = false;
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
    setText("challengeResult", "Movimento detectado — desafio demonstrativo (não valida o PAD)");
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
function clearPadAttemptUI(message = "Aguardando novas amostras") {
  setText("padState", padFailed ? "Indisponível" : padAvailable ? "Aguardando amostras" : "Não inicializado");
  setText("padVerdict", message);
  setText("padScore", "—");
  setText("padFrames", "0/0 amostras");
  setText("padClasses", "—");
  setText("padEvidenceModels", "—");
  setText("padLastFrame", "—");
  setText("padAgreement", "—");
  setText("padTemporal", "—");
  setText("padSampleHistory", "—");
  setText("padCrop", "—");
  setText("padFrameGeometry", "—");
  setText("padRaw", "—");
  setText("padModelScores", "—");
  setText("padInputStats", "—");
  setText("padOutputShape", "—");
  const preview = $("padPreview");
  preview?.getContext("2d")?.clearRect(0, 0, preview.width, preview.height);
}
function resetPadAttempt() {
  if (!padEngine || !padAvailable || padFailed) return;
  padEngine.reset();
  padAttemptNumber++;
  clearPadAttemptUI("Tentativa " + padAttemptNumber + " reiniciada — histórico zerado");
  setMessage("Histórico PAD zerado. Apresente agora um único cenário de teste.");
}
function updatePadUI(result) {
  if (result.ignored) return;
  const labels = ["Classe 0", "Classe 1", "Classe 2"];
  const evidenceVerdict = result.evidenceTemporal.verdict;
  setText("padState", evidenceVerdict === "sinais-convergentes-experimentais" ? "Sinais convergentes (experimental)" :
    evidenceVerdict === "divergencia-entre-modelos" ? "Divergência entre modelos" : "Coletando evidências");
  setText("padVerdict", evidenceVerdict === "sinais-convergentes-experimentais"
    ? "Os dois modelos favorecem a mesma direção — não é validação de vivacidade"
    : evidenceVerdict === "divergencia-entre-modelos"
      ? "Inconclusivo — os modelos apresentam evidências divergentes"
      : "Inconclusivo — amostras insuficientes");
  setText("padEvidenceModels", "Último frame #" + result.frameId + " — " + result.modelEvidence.map(item =>
    item.id + ": log-odds " + item.logOdds.toFixed(3) + " · suporte relativo " + (item.relativeSupport * 100).toFixed(1) + "%"
  ).join(" | "));
  setText("padLastFrame", "Frame #" + result.frameId + " · " + result.capturedAt + " · evidências individuais deste frame");
  setText("padAgreement", result.evidenceTemporal.agreement === null ? "—" :
    (result.evidenceTemporal.agreement * 100).toFixed(1) + "% de proximidade matemática (não é confiança)");
  setText("padTemporal", "JANELA (" + result.evidenceTemporal.samples + "/8; amostras com intervalo mínimo de 300 ms) · " +
    "V2 mediana " + result.evidenceTemporal.models.v2.medianLogOdds.toFixed(3) +
    " / MAD " + result.evidenceTemporal.models.v2.madLogOdds.toFixed(3) + " · " +
    "V1SE mediana " + result.evidenceTemporal.models.v1se.medianLogOdds.toFixed(3) +
    " / MAD " + result.evidenceTemporal.models.v1se.madLogOdds.toFixed(3));
  setText("padScore", (result.liveScore * 100).toFixed(1) + "%");
  setText("padFrames", result.votes + "/" + result.samples + " previsões da classe 1");
  setText("padClasses", result.probabilities.map((p, i) => labels[i] + ": " + (p * 100).toFixed(1) + "%").join(" · "));
  const modelInputs = result.modelInputs || [{
    id: "MiniFASNet-V2", crop: result.crop, inputStats: result.inputStats
  }];
  setText("padCrop", modelInputs.map(item => {
    const heightRatio = item.faceBox.height / item.sourceInfo.height * 100;
    const requested = item.id === "MiniFASNet-V2" ? 2.7 : 4.0;
    const effective = Math.min((item.sourceInfo.height - 1) / item.faceBox.height,
      (item.sourceInfo.width - 1) / item.faceBox.width, requested);
    const limit = effective < requested - 1e-3
      ? "LIMITADO por " + ((item.sourceInfo.height - 1) / item.faceBox.height <= (item.sourceInfo.width - 1) / item.faceBox.width ? "altura" : "largura")
      : "sem limite geométrico";
    return item.id + ": " + item.crop.x + ", " + item.crop.y + " · " +
      item.crop.width + " × " + item.crop.height + " px · expansão efetiva " +
      effective.toFixed(3) + "× / solicitada " + requested.toFixed(1) +
      "× · caixa " + heightRatio.toFixed(1) + "% da altura · " + limit;
  }).join(" | "));
  const historyLines = result.temporalSamples.map(sample => {
    const time = new Date(sample.capturedAt).toLocaleTimeString("pt-BR", { hour12: false });
    const models = sample.models.map(model =>
      model.id.replace("MiniFASNet-", "") + " E=" + model.logOdds.toFixed(2) +
      " · logits [" + model.rawOutputs.map(value => Number(value).toFixed(2)).join(", ") + "]" +
      " · crop (" + model.crop.x + "," + model.crop.y + ") " + model.crop.width + "×" + model.crop.height +
      " · escala " + model.effectiveScale.toFixed(2) + "×" +
      " · face " + (model.faceHeightRatio * 100).toFixed(1) + "%" +
      (model.cropLimitReason === "nenhum" ? "" : " · limite: " + model.cropLimitReason)
    ).join(" | ");
    return "#" + sample.frameId + " · " + time + " · " + models;
  });
  setText("padSampleHistory", historyLines.join("\n") || "Aguardando amostras");
  if (result.sourceInfo && result.faceBox) {
    const ratio = result.sourceInfo.width / result.sourceInfo.height;
    const ratioLabel = Math.abs(ratio - 0.75) < 0.015 ? "3:4 (compatível com a referência MiniVision)" : "fora de 3:4 (referência MiniVision)";
    setText("padFrameGeometry",
      result.sourceInfo.width + " × " + result.sourceInfo.height + " px · proporção " +
      ratio.toFixed(3) + " · " + ratioLabel +
      " · caixa MediaPipe/landmarks: " +
      result.faceBox.x.toFixed(1) + ", " + result.faceBox.y.toFixed(1) + " · " +
      result.faceBox.width.toFixed(1) + " × " + result.faceBox.height.toFixed(1) + " px"
    );
  } else {
    setText("padFrameGeometry", "—");
  }
  setText("padRaw", result.rawOutputs.map(item => item.id + ": " + item.values.map(v => Number(v).toFixed(5)).join(" · ")).join(" | "));
  setText("padModelScores", result.modelProbabilities.map(item => item.id + ": " + item.values.map((p, i) => "C" + i + " " + (p * 100).toFixed(1) + "%").join(", ")).join(" | "));
  setText("padInputStats", modelInputs.map(item =>
    item.id + ": min " + item.inputStats.min.toFixed(4) +
    " · máx " + item.inputStats.max.toFixed(4) +
    " · média " + item.inputStats.mean.toFixed(4) +
    " · " + item.inputStats.layout + " " + item.inputStats.range
  ).join(" | "));
  setText("padOutputShape", "[" + result.outputShape.join(", ") + "]");
  setText("padOutputKind", result.outputKind === "probabilities" ? "Probabilidades fornecidas pelo modelo (não calibradas)" : "Logits convertidos por softmax (não calibrado)");
  const preview = $("padPreview");
  const previewContext = preview?.getContext("2d");
  if (previewContext && result.previewCanvas) {
    previewContext.clearRect(0, 0, preview.width, preview.height);
    previewContext.drawImage(result.previewCanvas, 0, 0, preview.width, preview.height);
  }
}
async function loop() {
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
      if (padAvailable && !padFailed && !padBusy && now - lastPadAt >= 300) {
        padBusy = true; lastPadAt = now;
        try {
          const padResult = await padEngine.analyze(video, face);
          updatePadUI(padResult);
        } catch (error) {
          padFailed = true; padAvailable = false;
          setText("padState","Falha na inferência");
          setText("padVerdict","Falha técnica — resultado inconclusivo");
          setMessage("O motor PAD apresentou erro. A análise foi interrompida.");
          console.error("MiniFASNet PAD:", error);
        } finally { padBusy = false; }
      }
    } else {
      framesWithFace=0;
      setText("faceResult","Não detectado");
      setText("landmarkResult","—");
      setText("stabilityResult","Sem rosto");
      setMessage("Posicione o rosto dentro da moldura.");
      padEngine?.reset();
      setText("padState", padFailed ? "Indisponível" : padAvailable ? "Aguardando rosto" : "Não inicializado");
      setText("padVerdict","Aguardando rosto");
      setText("padScore","—");
      setText("padFrames","0/0 amostras");
      setText("padClasses","—");
      clearPadAttemptUI("Aguardando rosto — histórico reiniciado");
      setText("padFrameGeometry","—");
      setText("padRaw","—"); setText("padModelScores","—"); setText("padInputStats","—"); setText("padOutputShape","—");
      const preview = $("padPreview");
      preview?.getContext("2d")?.clearRect(0, 0, preview.width, preview.height);
    }
    fpsFrames++;
    if (!fpsStarted) fpsStarted=now;
    if (now-fpsStarted>=1000) { setText("fpsResult",String(Math.round(fpsFrames*1000/(now-fpsStarted))));fpsFrames=0;fpsStarted=now; }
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
    padEngine = new PadEngine();
    try {
      const contract = await padEngine.initialize(status => {
        setText("padState", status);
        if (status.startsWith("ONNX Runtime carregado")) setText("onnxState", "Runtime carregado");
      });
      setText("onnxState","Runtime carregado");
      setText("padError","");
      setText("padState","2 modelos carregados");
      setText("padVerdict","Aguardando rosto");
      setText("padScore","—");
      clearPadAttemptUI("Aguardando rosto");
      $("resetPadBtn").disabled = false;
      setText("padContract", contract.models.join(" + ") + " · logits [1,3]");
      padAvailable = true; padFailed = false;
    } catch (error) {
      padAvailable = false; padFailed = true;
      const runtimeFailed = String(error?.message || error).startsWith("Falha ao carregar o próprio ONNX Runtime Web");
      setText("onnxState", runtimeFailed ? "Falha na inicialização" : "Runtime carregado");
      setText("padError",error?.message || String(error));
      setText("padState","Modelo não inicializado");
      setText("padVerdict","Inconclusivo — não liberar");
      setMessage("A câmera funciona, mas o PAD não carregou. Nenhuma aprovação é possível.");
      console.error("Inicialização PAD:", error);
    }
    loop();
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
  padEngine?.dispose(); padEngine=null; padAvailable=false; padFailed=false; padBusy=false;
  $("resetPadBtn").disabled = true;
  $("startBtn").disabled=false; $("stopBtn").disabled=true;
  setText("cameraState","Câmera desligada");
  setText("faceResult","Aguardando");setText("landmarkResult","—");setText("stabilityResult","—");setText("fpsResult","—");
  setText("challengeTitle","Aguardando câmera");setText("challengeText","Depois de detectar o rosto, será solicitado um desafio demonstrativo.");
  setText("challengeResult","Não iniciado");$("challengeProgress").style.width="0%";
  setText("onnxState","Não carregado");setText("padState","Modelo não conectado");setText("padError","");
  setText("padVerdict","Aguardando câmera");setText("padScore","—");setText("padFrames","0/0 amostras");
  setText("padContract","—");clearPadAttemptUI("Aguardando câmera");
  setText("padRaw","—");setText("padModelScores","—");setText("padInputStats","—");setText("padOutputShape","—");setText("padOutputKind","—");
  const preview = $("padPreview");
  preview?.getContext("2d")?.clearRect(0, 0, preview.width, preview.height);
  setMessage("A câmera será iniciada somente após sua autorização.");
  framesWithFace=0;challenge=null;challengeDone=false;fpsFrames=0;fpsStarted=0;lastVideoTime=-1;lastPadAt=0;
}
$("startBtn").addEventListener("click",start);
$("stopBtn").addEventListener("click",stop);
$("resetPadBtn").addEventListener("click",resetPadAttempt);
window.addEventListener("pagehide",stop);
