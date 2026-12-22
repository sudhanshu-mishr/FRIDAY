#!/bin/bash
set -euo pipefail
export ONNXRUNTIME_NODE_INSTALL_CUDA=skip
npm ci
npm run voice:setup
python3 -m venv .local/piper
.local/piper/bin/python -m pip install 'piper-tts==1.3.0'
if [ ! -d .local/sara/.git ]; then
 git clone --no-checkout https://github.com/sudhanshu-mishr/sara.ai.git .local/sara
fi
git -C .local/sara checkout --detach dcf214387976ff77037886bdcd6c06c23ecb4cab
npm install --prefix .local/build esbuild@0.25.12 --no-audit
bash prepare.sh
