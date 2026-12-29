<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/logo-dark.png" />
  <img src="apps/web/public/logo.png" alt="Notate" width="96" />
</picture>

# Notate

**An AI lab for written music. Prelude, the base model, reads notes and predicts the next one.**

[Live demo](https://notelm.onrender.com) · [Clavier](https://notelm.onrender.com/app/) · [Playground](https://notelm.onrender.com/playground/)

![Python](https://img.shields.io/badge/python-3.13-3776AB?logo=python&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-2.x-EE4C2C?logo=pytorch&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-frontend-000000?logo=nextdotjs&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

</div>

---

## Overview

Notate is an end-to-end symbolic music system. It covers the corpus pipeline, tokenization,
model training and inference serving, plus the instrument people actually play: a
piano-roll editor running on a polyphonic synthesizer written from scratch as a Web
Audio `AudioWorklet`.

You write a few notes, Notate continues them, and you keep the parts you like and
ask for more. The model is a collaborator inside your editor, not a one-shot generator.

```
 ┌──────────────┐   notes    ┌──────────────────┐   tokens   ┌───────────────┐
 │  Piano roll  │ ─────────► │  FastAPI server  │ ─────────► │  Transformer  │
 │  (clavier)   │            │  /api/continue   │            │  (PyTorch)    │
 └──────▲───────┘            └──────────────────┘            └───────┬───────┘
        │      accept · edit · continue again                       │
        └───────────────────────── MIDI continuation ◄──────────────┘
        │
        ▼
 ┌──────────────────────────┐
 │  AudioWorklet synth      │ ──► real-time playback · WAV export
 └──────────────────────────┘
```

## Features

- **Interactive continuation.** The model is primed on your sketch and returns a
  continuation shown as a distinct layer. You accept it into the sketch, edit it and
  iterate.
- **Span infilling (Canon).** An encoder–decoder model fills a selected bar range using
  the music on both sides of the gap.
- **One-click generation.** The playground samples a complete phrase from scratch
  and plays it straight away.
- **Conditioning.** Optional EMOPIA-style emotion tokens (Q1–Q4) and General MIDI
  instrument tokens.
- **Custom synthesizer.** A polyphonic subtractive synth runs as an `AudioWorklet`. The
  same DSP code renders WAV exports, so what you export matches what you hear.
- **Score export.** Each generation can be downloaded as MIDI or MusicXML.
- **Desktop build.** The same interface ships as an Electron app.

## Models

| Model | Architecture | Task | Status |
|---|---|---|---|
| **Prelude** | Decoder-only Transformer | Base pretrain: continuation and generation | Released (`prelude.pt`) |
| **Etude** | Decoder-only Transformer | Experimental checkpoint | Included (`etude.pt`) |
| **Chaconne** | Decoder-only Transformer | Prelude's task at a larger scale | In development |
| **Canon** | Encoder–decoder (6 + 6 layers) | Bidirectional span infilling | In development |
| **Sinfonia** | To be decided | Multiple instruments | In development |

**Decoder:** 8 layers, d<sub>model</sub> = 512, 8 heads, FFN 2048 and rotary position
embeddings (RoPE). That comes to about 25M parameters, small enough to serve on CPU.

**Tokenization:** REMI (bar, position, pitch, velocity, duration), with optional emotion
and instrument prefix tokens. An event-based tokenizer is also included.

**Objective:** next-token cross-entropy with *musically weighted* token classes. Pitch
and meter tokens are weighted above velocity. An auxiliary pitch-class loss is also
applied.

## Quickstart

**Requirements:** [uv](https://github.com/astral-sh/uv), Python 3.13 and Node.js 20+.

```bash
git clone https://github.com/alanshen27/notate.git
cd notate
./scripts/setup.sh --fetch-pop909 --lab   # Python env, dependencies, POP909, UI build
./scripts/run_lab.sh                      # serves the app on http://localhost:8000
```

| Route | Description |
|---|---|
| `/` | Project site |
| `/playground/` | One-click phrase generation |
| `/app/` | **Clavier**, the full co-writing instrument |

To run the desktop app:

```bash
npm run desktop
```

## Training

Training corpora are fetched by script. None are stored in git.

```bash
./scripts/setup.sh --fetch-extra          # EMOPIA, Pop1K7, ADL piano, ASAP
cd src
python train.py --dataset pop --epochs 40
```

A typical recipe is to pretrain on a large piano corpus and then fine-tune on pop:

```bash
python train.py --dataset pretrain --epochs 20
python train.py --dataset pop --epochs 30 --lr 1e-4 \
  --weights checkpoints/transformer/remi/prelude.pt --start-epoch 0
```

Canon trains in two stages: first `--dataset instruments`, then `--dataset piano`.

<details>
<summary><b>Datasets</b></summary>

| Name | Flag | Contents |
|---|---|---|
| `pop909` | `--fetch-pop909` | 909 pop piano arrangements (default) |
| `pop1k7` | `--fetch-extra` | 1,747 pop piano transcriptions |
| `emopia` | `--fetch-extra` | Pop piano clips labelled with Q1–Q4 emotion |
| `adl` | `--fetch-extra` | ~11k piano MIDI files |
| `asap` | `--fetch-extra` | Aligned classical piano scores |
| `maestro` / `maestro_full` | `--fetch-maestro` | MAESTRO performances |
| `giantmidi` | `--fetch-ccby` | GiantMIDI-Piano (~10k classical transcriptions, CC BY) |
| `atepp` | `--fetch-ccby` | ATEPP (~11k expressive piano performances) |
| `pdmx` | `--fetch-ccby` | PDMX public-domain scores, all instruments |
| `gigamidi` | `--fetch-gigamidi` | GigaMIDI piano subset (gated, CC BY-NC) |

**Composite sets:**

| Set | Composition |
|---|---|
| `pop` | pop909 + pop1k7 + emopia |
| `pretrain` | maestro_full + adl + asap + CC BY piano sets |
| `instruments` | PDMX + piano corpora (all instruments) |
| `piano` | Piano-only mix |
| `all` | Every dataset present on disk |

Splits are 90/10 and made by file path. Emotion labels are read from EMOPIA file names,
and instrument tokens come from General MIDI program numbers.

</details>

<details>
<summary><b>Cloud training (RunPod)</b></summary>

```bash
python3 scripts/runpod_train.py check
python3 scripts/runpod_train.py train --recipe pop --epochs 40   # or --recipe pretrain-finetune
python3 scripts/runpod_train.py monitor --budget 200 --max-hours 48
python3 scripts/runpod_train.py terminate
```

Copy `.env.example` to `.env` and set `RUNPOD_API_KEY`. The optional SMTP settings
send email notifications when training finishes.

</details>

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/checkpoints` | List available checkpoints |
| `POST` | `/api/continue` | Continue a sketch, given `{ notes, emotion? }` |
| `POST` | `/api/generate` | Generate from scratch or from a seed MIDI file |
| `POST` | `/api/fill` | Infill a bar range (Canon checkpoints only) |
| `GET` | `/api/runs/{id}/generated.midi` | Download a generation as MIDI |
| `GET` | `/api/runs/{id}/score.musicxml` | Download a generation as MusicXML |

## Deployment

Notate runs on [Render](https://render.com) as two services, defined in
[`render.yaml`](render.yaml):

| Service | Image | Role |
|---|---|---|
| `notelm` | `Dockerfile` | Next.js static site; reverse-proxies `/api` |
| `notelm-api` | `Dockerfile.api` | FastAPI and PyTorch CPU inference |

Training runs on GPU (RunPod) and inference runs on CPU. The API needs about
8 GB of RAM; a 512 MB instance runs out of memory loading PyTorch.

## Project structure

```
notate/
├── apps/
│   ├── web/              Next.js site, playground and clavier (+ Electron shell)
│   └── afterbar/         Legacy Vite prototype of clavier
├── src/
│   ├── api.py            FastAPI inference server
│   ├── train.py          Training entry point
│   ├── inference.py      Sampling
│   ├── models/           Transformer (decoder) and Canon (encoder–decoder)
│   └── utils/            Tokenizers, corpus registry, losses, MIDI utilities
├── scripts/              Setup, dataset fetching, training and cloud tooling
├── deploy/               Production web server
└── render.yaml           Render deployment blueprint
```

## License

Released under the [MIT License](LICENSE). Datasets keep their own licenses. Check
each one before redistributing models trained on it. GigaMIDI, for example, is
non-commercial.
