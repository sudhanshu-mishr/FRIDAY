import io, sys, wave
from piper import PiperVoice
voice = PiperVoice.load('.local/amy.onnx')
buffer = io.BytesIO()
with wave.open(buffer, 'wb') as wav:
    voice.synthesize_wav(sys.stdin.read(), wav)
sys.stdout.buffer.write(buffer.getvalue())
