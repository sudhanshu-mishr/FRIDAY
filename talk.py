"""One resident voice per server. One JSON line per utterance."""
import base64
import io
import json
import sys
import wave

import onnxruntime as ort
from piper import PiperVoice

# Keep CPU available for Gemma, camera inference and audio capture.
options = ort.SessionOptions()
options.intra_op_num_threads = 2
options.inter_op_num_threads = 1
from piper.config import PiperConfig
with open(".local/amy.onnx.json", encoding="utf8") as config:
    voice = PiperVoice(
        session=ort.InferenceSession(".local/amy.onnx", sess_options=options,
                                     providers=["CPUExecutionProvider"]),
        config=PiperConfig.from_dict(json.load(config)),
    )

for line in sys.stdin:
    try:
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as wav:
            voice.synthesize_wav(json.loads(line), wav)
        print(base64.b64encode(buffer.getvalue()).decode("ascii"), flush=True)
    except Exception as error:
        print(error, file=sys.stderr)
        print("ERROR", flush=True)
