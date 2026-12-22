# FRIDAY

A standalone local workspace for webcam gestures, movable panels, screen sharing, musical strings and local model answers. The Diagrams and V8 modes integrate two optional personal-use downloads by Volvex AI. No BRAD or Claude installation is required.

## Install on Linux with Node 22 and Chrome

Save the original unmodified ai-interactive-interface-lite-v2.zip and v8-engine-v4.zip in ~/Downloads. The archive names and exact versions matter. Stop the previous Halo server with Ctrl+C because both use port 4818.

```sh
git clone https://github.com/sudhanshu-mishr/FRIDAY.git
cd FRIDAY
ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci
npm run setup
npm run voice:setup
npm start
```

For another download directory use `npm run setup -- /path/to/folder`. The installer checks SHA-256 fingerprints before extracting locally. It does not execute either archive's launcher. Both archives are needed for full setup. Without them the home page still has pointer controls and text answers.

Open http://127.0.0.1:4818 in desktop Chrome. For AI, start Ollama locally with gemma3:4b installed or select another local text model with HALO_MODEL. Voice runs locally after setup. The microphone is released after recording. Allow camera and microphone only for modes you want. Navigation replaces the current workspace and clears panels. Close screen shares before changing mode.

## Controls

- Home — Drag panel titles or enable camera and pinch. Use the interactive diagram button below an AI answer to explore that question in Diagrams.
- Diagrams — W opens a built-in example. T types a topic. Hold Space for voice. Pinch a pane with both hands and pull apart to open its child diagram. K switches music mode. Custom diagrams use Ollama, generating each level on demand. Generated connections follow the order of model steps.
- V8 engine — Press A or frame with two L-shaped hands. Enter starts or stops the engine. M changes appearance. Spread fists while stopped to separate parts. Pinch to rotate. Requires WebGL 2. Use hardware acceleration and close other heavy tabs on low-power laptops.
- Use the lower-left navigation links to switch back. The original guides are under .local in the respective module folders. Their standalone server instructions do not apply here.

## Maintenance

Run `npm test` for the diagram tests and, after local installation, the engine gesture and audio suites. After upstream changes run `git pull --ff-only && npm ci && npm test`. Re-run setup if archive versions change. Keep .local and both ZIPs out of Git. The original modules retain their own licenses and attribution. This repository contains the integration, not the personal-use downloads.

## Local English voice

Run `npm run voice:setup` once with internet access to download and verify the quantized Xenova/whisper-tiny.en files from Hugging Face (~41 MB). CPU inference uses Transformers.js and ONNX Runtime. Voice does not require the two personal-use modules for home mode. Ollama handles the resulting question separately.

Click Voice, speak, then click Send. Escape cancels. In Diagrams hold Space until done. Allow microphone permission in Chrome. Recording stops automatically after 24 seconds and submits the transcript. The first transcription loads the model into memory. Audio goes to the loopback server only and is not written to disk. Check Linux Settings → Sound → Input if the level meter stays flat. Reload any open FRIDAY tabs after restarting.
