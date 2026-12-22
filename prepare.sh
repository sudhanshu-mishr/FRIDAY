set -euo pipefail
mkdir -p .local/models/onnx-community/whisper-base/onnx
while read -r hash file; do
 if echo "$hash  $file" | sha256sum --status -c - 2>/dev/null; then continue; fi
 if [[ $file == .local/amy.* ]]; then
 url="https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/amy/medium/en_US-amy-medium.${file#.local/amy.}"
 else
 url="https://huggingface.co/onnx-community/whisper-base/resolve/main/${file#.local/models/onnx-community/whisper-base/}"
 fi
 curl --retry 3 -fL "$url" -o "$file.part"
 echo "$hash  $file.part" | sha256sum -c -
 mv "$file.part" "$file"
done < plus.sha256
.local/build/node_modules/.bin/esbuild .local/sara/web/src/romanizer/runtime.ts --bundle --format=esm --define:import.meta.env.BASE_URL='"/sara/"' --outfile=.local/roman.js
echo 'FRIDAY voice pack installed.'
