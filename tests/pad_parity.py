#!/usr/bin/env python3
"""Numerical parity check: MiniFASNet PyTorch checkpoints vs pinned ONNX, using production BGR [0,255] inputs."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

import numpy as np
import onnx
import onnxruntime as ort
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / ".parity-work"
WORK.mkdir(exist_ok=True)
UPSTREAM = WORK / "Silent-Face-Anti-Spoofing"
YAKHYO = WORK / "face-anti-spoofing"
PTH = WORK / "2.7_80x80_MiniFASNetV2.pth"
ONNX = WORK / "minifasnet_v2.onnx"
PTH_V1SE = WORK / "MiniFASNetV1SE.pth"
ONNX_V1SE = WORK / "MiniFASNetV1SE.onnx"

PTH_URL = "https://raw.githubusercontent.com/minivision-ai/Silent-Face-Anti-Spoofing/master/resources/anti_spoof_models/2.7_80x80_MiniFASNetV2.pth"
ONNX_URL = "https://huggingface.co/garciafido/minifasnet-v2-anti-spoofing-onnx/resolve/d29c87568ca9b5662da803b10f217c4db20b142b/minifasnet_v2.onnx"
PTH_SHA256 = "a5eb02e1843f19b5386b953cc4c9f011c3f985d0ee2bb9819eea9a142099bec0"
ONNX_SHA256 = "d7b3cd9ba8a7ceb13baa8c4720902e27ca3112eff52f926c08804af6b6eecc7b"
PTH_V1SE_URL = "https://github.com/yakhyo/face-anti-spoofing/releases/download/weights/MiniFASNetV1SE.pth"
ONNX_V1SE_URL = "https://github.com/yakhyo/face-anti-spoofing/releases/download/weights/MiniFASNetV1SE.onnx"
PTH_V1SE_SHA256 = "db63bfb95078dd710c6261dee6b8b790f83644bdc784b79a803f50463dee3df8"
ONNX_V1SE_SHA256 = "ebab7f90c7833fbccd46d3a555410e78d969db5438e169b6524be444862b3676"


def download(url: str, destination: Path) -> None:
    if destination.exists():
        return
    subprocess.run(["curl", "-fL", "--retry", "3", url, "-o", str(destination)], check=True)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> int:
    if not UPSTREAM.exists():
        subprocess.run(
            ["git", "clone", "--depth", "1", "https://github.com/minivision-ai/Silent-Face-Anti-Spoofing.git", str(UPSTREAM)],
            check=True,
        )
    if not YAKHYO.exists():
        subprocess.run(
            ["git", "clone", "--depth", "1", "https://github.com/yakhyo/face-anti-spoofing.git", str(YAKHYO)],
            check=True,
        )
    download(PTH_URL, PTH)
    download(ONNX_URL, ONNX)
    download(PTH_V1SE_URL, PTH_V1SE)
    download(ONNX_V1SE_URL, ONNX_V1SE)

    actual_pth_hash = sha256(PTH)
    actual_onnx_hash = sha256(ONNX)
    actual_v1se_pth_hash = sha256(PTH_V1SE)
    actual_v1se_onnx_hash = sha256(ONNX_V1SE)
    if actual_v1se_pth_hash != PTH_V1SE_SHA256:
        raise RuntimeError(f"V1SE PyTorch checkpoint SHA-256 mismatch: {actual_v1se_pth_hash}")
    if actual_v1se_onnx_hash != ONNX_V1SE_SHA256:
        raise RuntimeError(f"V1SE ONNX SHA-256 mismatch: {actual_v1se_onnx_hash}")
    if actual_pth_hash != PTH_SHA256:
        raise RuntimeError(f"PyTorch checkpoint SHA-256 mismatch: {actual_pth_hash}")
    if actual_onnx_hash != ONNX_SHA256:
        raise RuntimeError(f"ONNX SHA-256 mismatch: {actual_onnx_hash}")

    upstream_test_source = (UPSTREAM / "test.py").read_text(encoding="utf-8")
    if "if label == 1:" not in upstream_test_source:
        raise RuntimeError("Could not verify the upstream real-face class index.")
    sys.path.insert(0, str(UPSTREAM))
    from src.model_lib.MiniFASNet import MiniFASNetV2
    sys.path.insert(0, str(YAKHYO))
    from models.fastnet import MiniFASNetV1SE as YakhyoMiniFASNetV1SE

    # Minivision custom ToTensor preserves raw uint8 pixel magnitudes; both production models use BGR [0,255].
    model = MiniFASNetV2(
        embedding_size=128,
        conv6_kernel=(5, 5),
        drop_p=0.2,
        num_classes=3,
        img_channel=3,
    )
    state = torch.load(PTH, map_location="cpu", weights_only=True)
    # The official upstream loader strips DataParallel's "module." prefix.
    if state and all(key.startswith("module.") for key in state):
        state = {key[7:]: value for key, value in state.items()}
    model.load_state_dict(state, strict=True)
    model.eval()

    graph = onnx.load(str(ONNX))
    graph_output_nodes = [node.op_type for node in graph.graph.node[-8:]]
    session = ort.InferenceSession(str(ONNX), providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name
    output_name = session.get_outputs()[0].name

    # The V1SE release checkpoint uses yakhyo's refactored module/key layout.
    # Compare it against the exact architecture that produced this ONNX release.
    v1se_model = YakhyoMiniFASNetV1SE()
    v1se_state = torch.load(PTH_V1SE, map_location="cpu", weights_only=True)
    if v1se_state and all(key.startswith("module.") for key in v1se_state):
        v1se_state = {key[7:]: value for key, value in v1se_state.items()}
    v1se_model.load_state_dict(v1se_state, strict=True)
    v1se_model.eval()
    v1se_session = ort.InferenceSession(str(ONNX_V1SE), providers=["CPUExecutionProvider"])
    v1se_input_name = v1se_session.get_inputs()[0].name
    v1se_output_name = v1se_session.get_outputs()[0].name

    fixtures = {
        "zeros": np.zeros((1, 3, 80, 80), dtype=np.float32),
        "ramp": np.linspace(0.0, 255.0, 3 * 80 * 80, dtype=np.float32).reshape(1, 3, 80, 80),
        "seeded_random": (np.random.default_rng(20261217).random((1, 3, 80, 80), dtype=np.float32) * 255.0),
    }

    comparisons = []
    max_abs = 0.0
    for name, tensor in fixtures.items():
        with torch.no_grad():
            torch_logits = model(torch.from_numpy(tensor)).cpu().numpy()
            torch_probabilities = F.softmax(torch.from_numpy(torch_logits), dim=1).cpu().numpy()
        onnx_output = np.asarray(session.run([output_name], {input_name: tensor})[0])
        if onnx_output.shape != (1, 3):
            raise RuntimeError(f"Unexpected ONNX output shape: {onnx_output.shape}")

        # The exported artifact is documented as softmax probabilities.
        # Compare both possible contracts, then record which one is numerically equivalent.
        raw_error = float(np.max(np.abs(onnx_output - torch_logits)))
        probability_error = float(np.max(np.abs(onnx_output - torch_probabilities)))
        expected = torch_probabilities if probability_error <= raw_error else torch_logits
        selected_error = min(raw_error, probability_error)
        max_abs = max(max_abs, selected_error)
        onnx_class = int(np.argmax(onnx_output, axis=1)[0])
        torch_class = int(np.argmax(torch_logits, axis=1)[0])
        comparisons.append({
            "fixture": name,
            "torch_logits": torch_logits[0].astype(float).tolist(),
            "torch_softmax": torch_probabilities[0].astype(float).tolist(),
            "onnx_output": onnx_output[0].astype(float).tolist(),
            "raw_logits_max_abs_error": raw_error,
            "softmax_max_abs_error": probability_error,
            "best_contract": "softmax_probabilities" if probability_error <= raw_error else "logits",
            "selected_max_abs_error": selected_error,
            "torch_argmax": torch_class,
            "onnx_argmax": onnx_class,
            "argmax_matches": torch_class == onnx_class,
            "onnx_output_sum": float(np.sum(onnx_output)),
        })

    # Both production pipelines preserve raw float32 BGR pixel values in [0,255].
    # The same production-range fixtures are used for V2 and V1SE.
    v1se_comparisons = []
    v1se_max_abs = 0.0
    for name, tensor in fixtures.items():
        with torch.no_grad():
            torch_logits = v1se_model(torch.from_numpy(tensor)).cpu().numpy()
        onnx_output = np.asarray(v1se_session.run([v1se_output_name], {v1se_input_name: tensor})[0])
        if onnx_output.shape != (1, 3):
            raise RuntimeError(f"Unexpected V1SE ONNX output shape: {onnx_output.shape}")
        error = float(np.max(np.abs(onnx_output - torch_logits)))
        v1se_max_abs = max(v1se_max_abs, error)
        v1se_comparisons.append({
            "fixture": name,
            "torch_logits": torch_logits[0].astype(float).tolist(),
            "onnx_output": onnx_output[0].astype(float).tolist(),
            "max_abs_error": error,
            "argmax_matches": int(np.argmax(torch_logits)) == int(np.argmax(onnx_output)),
        })

    report = {
        "checkpoint_sha256": actual_pth_hash,
        "onnx_sha256": actual_onnx_hash,
        "v1se_checkpoint_sha256": actual_v1se_pth_hash,
        "v1se_onnx_sha256": actual_v1se_onnx_hash,
        "torch_version": torch.__version__,
        "onnxruntime_version": ort.__version__,
        "onnx_graph_tail_ops": graph_output_nodes,
        "live_class_index": 1,
        "class_convention": "Minivision upstream test.py declares class index 1 as real",
        "fixtures": comparisons,
        "max_selected_abs_error": max_abs,
        "v2_input_range": "[0,255] BGR float32 NCHW (Minivision custom ToTensor; production range)",
        "v1se_input_range": "[0,255] BGR float32 NCHW (Yakhyo; production range)",
        "v1se_fixtures": v1se_comparisons,
        "v1se_max_abs_error": v1se_max_abs,
        "tolerance": 0.0001,
    }
    output = ROOT / "PAD_PARITY_REPORT.json"
    output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))

    if any(not item["argmax_matches"] for item in comparisons):
        raise RuntimeError("ONNX/PyTorch class argmax mismatch.")
    if any(item["best_contract"] != "logits" for item in comparisons):
        raise RuntimeError("ONNX output contract differs from the verified PyTorch logits.")
    if any(not item["argmax_matches"] for item in v1se_comparisons):
        raise RuntimeError("V1SE ONNX/PyTorch class argmax mismatch.")
    if v1se_max_abs > report["tolerance"]:
        raise RuntimeError(f"V1SE ONNX/PyTorch numerical parity failed: max error {v1se_max_abs}")
    if max_abs > report["tolerance"]:
        raise RuntimeError(f"ONNX/PyTorch numerical parity failed: max error {max_abs}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
