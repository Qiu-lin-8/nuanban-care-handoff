#!/usr/bin/env python3
"""离线中文 ASR 探针（阶段 B 上半）

用 sherpa-onnx + Paraformer（int8）在本机离线识别中文语音，输出结构化 JSON，
再交给 `scripts/asr_to_record.mjs` 喂进 domain.js 的 parseUtterance —— 打通
「语音 → 文本 → 六维结构化记录」的完整链路，全程不联网。

依赖（已离线部署在仓库外的 .vendor 与 models 目录）：
  PYTHONPATH=.vendor  python scripts/asr_probe.py models/paraformer-zh-small/test_wavs/5-henan.wav

用法：
  python scripts/asr_probe.py <wav...>        # 打印每段识别结果
  python scripts/asr_probe.py --json <wav>    # 只输出纯 JSON（供管道）
"""
import json
import sys
import wave

import numpy as np
import sherpa_onnx

MODEL_DIR = "models/paraformer-zh-small"


def read_wav(path: str):
    with wave.open(path, "rb") as handle:
        if handle.getframerate() != 16000:
            raise ValueError(f"{path} 需要 16kHz 采样率，实际 {handle.getframerate()}")
        channels = handle.getnchannels()
        samples = np.frombuffer(handle.readframes(handle.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
        if channels > 1:
            samples = samples.reshape(-1, channels).mean(axis=1)
    return samples


def build_recognizer():
    return sherpa_onnx.OfflineRecognizer.from_paraformer(
        paraformer=MODEL_DIR + "/model.int8.onnx",
        tokens=MODEL_DIR + "/tokens.txt",
        num_threads=2,
        sample_rate=16000,
        feature_dim=80,
        decoding_method="greedy_search",
        debug=False,
    )


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:  # noqa: BLE001
        pass

    args = [arg for arg in sys.argv[1:] if not arg.startswith("--")]
    as_json = "--json" in sys.argv
    if not args:
        print(__doc__)
        return 2

    recognizer = build_recognizer()
    results = []
    for path in args:
        samples = read_wav(path)
        stream = recognizer.create_stream()
        stream.accept_waveform(16000, samples)
        recognizer.decode_stream(stream)
        results.append({"file": path, "durationSec": round(len(samples) / 16000, 2), "text": stream.result.text.strip()})

    if as_json:
        print(json.dumps(results, ensure_ascii=False))
    else:
        for item in results:
            print(f"[{item['durationSec']}s] {item['file']}")
            print(f"   → {item['text']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
