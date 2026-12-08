"""Isolated optional CPU ranker. Studio supplies only fixed vocabulary codes."""
import hashlib
import json
import sys
from pathlib import Path

MODEL_FILES = {
    "tokenizer.json": "d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66",
    "onnx/model.onnx": "5d3e70fd0c9ff14b9b5169a51e957b7a9c74897afd0a35ce4bd318150c1d4d4a",
}
root = Path(sys.argv[1])
for filename, expected in MODEL_FILES.items():
    with (root / filename).open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
            raise ValueError("Pinned model bytes required")

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

request = json.load(sys.stdin)
tokenizer = Tokenizer.from_file(str(root / "tokenizer.json"))
tokenizer.enable_truncation(max_length=128)
tokenizer.enable_padding()
batch = tokenizer.encode_batch([(request["query"], row["text"]) for row in request["questions"]])
options = ort.SessionOptions()
options.intra_op_num_threads = 1
options.inter_op_num_threads = 1
model = ort.InferenceSession(str(root / "onnx/model.onnx"), options, providers=["CPUExecutionProvider"])
arrays = {"input_ids": "ids", "attention_mask": "attention_mask", "token_type_ids": "type_ids"}
inputs = {i.name: np.asarray([getattr(item, arrays[i.name]) for item in batch], dtype=np.int64)
          for i in model.get_inputs()}
scores = model.run(None, inputs)[0].reshape(len(batch))
print(json.dumps([{"id": row["id"], "score": float(score)}
                  for row, score in zip(request["questions"], scores, strict=True)], allow_nan=False))
