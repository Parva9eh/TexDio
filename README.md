# TexDio

**Turn images of printed text into editable text and natural speech** — built for accessibility, learning, and listening on the go.

<p align="center">
  <a href="https://texdio.vercel.app"><img src="https://img.shields.io/badge/Live_Demo-texdio.vercel.app-1a237e?style=for-the-badge" alt="Live demo"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20+-339933?style=flat-square&logo=node.js" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react" alt="React 18">
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite" alt="Vite 6">
  <img src="https://img.shields.io/badge/Azure-AI_F0-0078D4?style=flat-square&logo=microsoftazure" alt="Azure AI F0">
</p>

<p align="center">
  <a href="https://texdio.vercel.app">Live demo</a> ·
  <a href="./SETUP.md">Setup guide</a> ·
  <a href="https://github.com/Parva9eh/TexDio">GitHub</a>
</p>

<p align="center">
  <a href="https://texdio.vercel.app">
    <img
      src="client/src/assets/images/showcase.png"
      alt="TexDio responsive showcase — mobile, tablet, laptop, and desktop"
      width="860"
    />
  </a>
</p>

<p align="center"><em>Click the showcase to open the live demo.</em></p>

---

## Overview

TexDio is a full-stack web app that extracts text from photos (OCR), lets you edit and translate it, and generates downloadable audio. Each upload runs through a **job-based pipeline** with its own ID — no shared state, no database required.

This repository is the maintained **v2 rewrite** of the original TexDio capstone project.

## Live demo

**[texdio.vercel.app](https://texdio.vercel.app)** runs in **demo mode** to protect free-tier Azure quotas.

### Best way to try it

1. Open the live demo
2. Click **Try with sample image** — no upload or sign-up needed
3. Wait for OCR to finish, then review the extracted text on step 2

![TexDio demo — sample image to extracted text](client/src/assets/images/demo.gif)

### Demo limits

- **Try with sample image** is the fastest path and uses the bundled demo photo
- File upload also works; image URL upload stays **visible but inactive**
- Live voice preview and word pronunciation stay **visible but inactive**
- Usage is rate-limited — see [Public demo mode](./SETUP.md#public-demo-mode) in SETUP.md

## Features

|                      |                                                                             |
| -------------------- | --------------------------------------------------------------------------- |
| **OCR**              | Azure Image Analysis 4.0 — extract text from photos (JPEG, PNG, WebP, HEIC) |
| **Edit & translate** | Fix OCR mistakes, translate to supported languages                          |
| **Text-to-speech**   | Choose language and voice; listen in-browser or download audio              |
| **Exports**          | Text, audio, SRT, EPUB, and bundled downloads                               |
| **Responsive UI**    | Mobile-first workflow with step-by-step guidance                            |
| **Demo-safe**        | Rate limits, job TTL, and inactive controls for public hosting              |

## Tech stack

| Layer       | Technologies                                 |
| ----------- | -------------------------------------------- |
| Frontend    | React 18, Vite, CSS custom properties        |
| Backend     | Node.js 20+, Express                         |
| AI services | Azure Vision (OCR), Speech (TTS), Translator |
| Deploy      | Vercel (client) + Render Free (API)          |

## Quick start

**Prerequisites:** Node.js 20+, Azure AI resources on the **F0 (free)** tier (Vision, Speech, Translator).

```bash
npm run install:all

cp server/.env.example server/.env
# Add your Azure keys — see SETUP.md

npm run check:azure
npm run dev
```

| Service | Local URL             |
| ------- | --------------------- |
| Client  | http://localhost:5173 |
| API     | http://localhost:8080 |

Full Azure setup, `$0` production deploy, and troubleshooting: **[SETUP.md](./SETUP.md)**.

## How it works

1. **Upload** an image — or click **Try with sample image** on the live demo
2. **Review** extracted text — edit, show OCR confidence, translate
3. **Generate** audio with your chosen language and voice
4. **Export** text, audio, subtitles, or an EPUB bundle

## Project structure

```
TexDio/
├── client/                 # Vite + React frontend
│   └── src/
│       ├── components/
│       ├── api/
│       └── assets/images/  # Branding, showcase & demo assets
├── server/                 # Express API
│   ├── src/
│   │   ├── routes/
│   │   ├── services/       # Azure integrations
│   │   ├── store/          # Job state (in-memory + disk)
│   │   └── config/
│   └── storage/jobs/       # Per-job files (gitignored)
├── SETUP.md
└── render.yaml
```

## API overview

| Method | Endpoint                  | Description                    |
| ------ | ------------------------- | ------------------------------ |
| `POST` | `/api/jobs`               | Create job from image upload   |
| `POST` | `/api/jobs/url`           | Create job from image URL      |
| `GET`  | `/api/jobs/:id`           | Job status and extracted text  |
| `POST` | `/api/jobs/:id/translate` | Translate text                 |
| `POST` | `/api/jobs/:id/speech`    | Generate TTS audio             |
| `GET`  | `/api/jobs/:id/audio`     | Stream generated audio         |
| `GET`  | `/api/regions`            | Supported languages and voices |
| `GET`  | `/api/health`             | Server status and demo limits  |

## What's new in v2

- Job-based pipeline — isolated per upload, no shared files
- No database — voices and languages in static config
- Environment-based secrets — API keys never in the client bundle
- Image Analysis 4.0 OCR — current Azure Read API
- Async/await throughout — clearer error handling end-to-end

## Development

TexDio v2 was built with development assistance from **Grok Build** by **SpaceXAI**, using **Visual Studio Code** — architecture, deployment hardening, demo-mode UX, mobile layout, screenshot tooling, and README polish.

<p align="center">
  <a href="https://code.visualstudio.com/">
    <img src="https://img.shields.io/badge/Visual%20Studio%20Code-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="Visual Studio Code">
  </a>
  <a href="https://x.ai/grok">
    <img src="https://img.shields.io/badge/Grok-SpaceXAI-000000?style=for-the-badge&logo=xai&logoColor=white" alt="Grok by SpaceXAI">
  </a>
</p>

## License

[MIT](./LICENSE)
