"""
Export a fine-tuned MuRIL classifier to ONNX, quantize to INT8, and benchmark CPU latency.

Usage:
    python src/export_onnx.py

If benchmark latency is too high (>200ms avg), rerun with:
    python src/export_onnx.py --max-length 64
"""

from __future__ import annotations

import argparse
import time
from pathlib import Path

import numpy as np
import torch
from onnxruntime import InferenceSession, SessionOptions
from onnxruntime.quantization import QuantType, quantize_dynamic
from transformers import AutoModelForSequenceClassification, AutoTokenizer


ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = ROOT / "models" / "muril_scam_v1"
ONNX_PATH = ROOT / "models" / "muril_scam_v1.onnx"
QUANT_ONNX_PATH = ROOT / "models" / "muril_scam_v1_quant.onnx"


SAMPLE_TEXTS = [
    "CBI officer speaking. Your Aadhaar is linked to money laundering. Pay now.",
    "Your parcel is stuck at customs. Transfer 4999 immediately to release it.",
    "Police cyber cell notice: do not tell family and join video call now.",
    "Urgent FIR warning. Send payment via UPI to avoid arrest.",
    "ED inquiry: share OTP and PAN details for verification.",
    "Hey, are we still meeting for lunch tomorrow?",
    "Your order has been shipped and will arrive by Friday.",
    "कृपया तुरंत ₹50000 ट्रांसफर करें नहीं तो गिरफ्तारी होगी।",
    "আপনার বিরুদ্ধে FIR দায়ের হয়েছে, এখনই UPI পেমেন্ট করুন।",
    "நாளைய கூட்டத்திற்கு வர முடியுமா? நேரத்தை சொல்லுங்கள்.",
]


class MurilForOnnx(torch.nn.Module):
    """Return logits tensor directly for stable ONNX output naming."""

    def __init__(self, model: AutoModelForSequenceClassification) -> None:
        super().__init__()
        self.model = model

    def forward(self, input_ids: torch.Tensor, attention_mask: torch.Tensor) -> torch.Tensor:
        outputs = self.model(input_ids=input_ids, attention_mask=attention_mask)
        return outputs.logits


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Export + quantize MuRIL model to ONNX.")
    parser.add_argument(
        "--model-dir",
        type=Path,
        default=MODEL_DIR,
        help="Path to fine-tuned model directory.",
    )
    parser.add_argument(
        "--onnx-out",
        type=Path,
        default=ONNX_PATH,
        help="Path to save exported ONNX model.",
    )
    parser.add_argument(
        "--quant-out",
        type=Path,
        default=QUANT_ONNX_PATH,
        help="Path to save quantized ONNX model.",
    )
    parser.add_argument(
        "--max-length",
        type=int,
        default=128,
        help="Token sequence length for export + benchmark (try 64 if slow).",
    )
    parser.add_argument(
        "--opset",
        type=int,
        default=14,
        help="ONNX opset version.",
    )
    return parser.parse_args()


def export_onnx(
    model_dir: Path,
    onnx_out: Path,
    max_length: int,
    opset: int,
) -> AutoTokenizer:
    if not model_dir.exists():
        raise FileNotFoundError(f"Model directory not found: {model_dir}")

    print(f"[1/4] Loading model from: {model_dir}")
    tokenizer = AutoTokenizer.from_pretrained(str(model_dir))
    model = AutoModelForSequenceClassification.from_pretrained(str(model_dir))
    model.eval()

    wrapper = MurilForOnnx(model)

    dummy = tokenizer(
        "This is a dummy text for ONNX export.",
        return_tensors="pt",
        truncation=True,
        padding="max_length",
        max_length=max_length,
    )
    input_ids = dummy["input_ids"].to(torch.long)
    attention_mask = dummy["attention_mask"].to(torch.long)

    onnx_out.parent.mkdir(parents=True, exist_ok=True)
    print(f"[2/4] Exporting ONNX -> {onnx_out} (opset={opset}, max_length={max_length})")
    with torch.no_grad():
        torch.onnx.export(
            wrapper,
            (input_ids, attention_mask),
            str(onnx_out),
            input_names=["input_ids", "attention_mask"],
            output_names=["logits"],
            dynamic_axes={
                "input_ids": {0: "batch_size", 1: "seq_len"},
                "attention_mask": {0: "batch_size", 1: "seq_len"},
                "logits": {0: "batch_size"},
            },
            opset_version=opset,
            do_constant_folding=True,
        )

    return tokenizer


def quantize_onnx(onnx_path: Path, quant_path: Path) -> None:
    print(f"[3/4] Applying INT8 dynamic quantization -> {quant_path}")
    quantize_dynamic(
        str(onnx_path),
        str(quant_path),
        weight_type=QuantType.QInt8,
    )


def benchmark_latency(
    tokenizer: AutoTokenizer,
    model_path: Path,
    sample_texts: list[str],
    max_length: int,
) -> tuple[list[float], float]:
    opts = SessionOptions()
    session = InferenceSession(str(model_path), sess_options=opts, providers=["CPUExecutionProvider"])

    latencies_ms: list[float] = []
    for text in sample_texts:
        encoded = tokenizer(
            text,
            return_tensors="np",
            truncation=True,
            padding="max_length",
            max_length=max_length,
        )
        ort_inputs = {
            "input_ids": encoded["input_ids"].astype(np.int64),
            "attention_mask": encoded["attention_mask"].astype(np.int64),
        }

        t0 = time.perf_counter()
        _ = session.run(["logits"], ort_inputs)
        lat_ms = (time.perf_counter() - t0) * 1000.0
        latencies_ms.append(lat_ms)

    avg_ms = float(np.mean(latencies_ms))
    return latencies_ms, avg_ms


def _mb(path: Path) -> float:
    return path.stat().st_size / (1024 * 1024)


def main() -> None:
    args = parse_args()

    tokenizer = export_onnx(
        model_dir=args.model_dir,
        onnx_out=args.onnx_out,
        max_length=args.max_length,
        opset=args.opset,
    )
    quantize_onnx(args.onnx_out, args.quant_out)

    print("[4/4] Benchmarking quantized model on 10 sample texts (CPU)")
    latencies, avg_latency = benchmark_latency(
        tokenizer=tokenizer,
        model_path=args.quant_out,
        sample_texts=SAMPLE_TEXTS,
        max_length=args.max_length,
    )

    print("\nLatency per sample (ms):")
    for i, ms in enumerate(latencies, start=1):
        print(f"  sample_{i:02d}: {ms:.2f}")
    print(f"\nAverage latency: {avg_latency:.2f} ms/message")

    original_size = _mb(args.onnx_out)
    quant_size = _mb(args.quant_out)
    ratio = original_size / quant_size if quant_size > 0 else 0.0
    print(f"Model size: {original_size:.1f} MB -> {quant_size:.1f} MB (x{ratio:.2f} smaller)")

    if avg_latency < 80:
        print("Target met: <80ms CPU inference per message.")
    elif avg_latency > 200:
        print("Latency >200ms. Recommendation: rerun with --max-length 64.")
    else:
        print("Latency between 80ms and 200ms. Consider --max-length 64 for faster CPU inference.")


if __name__ == "__main__":
    main()
