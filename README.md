# TexDio

**Turns images of printed text into editable text and natural speech** — built for accessibility, learning, and listening on the go.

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

TexDio is a full-stack web app that extracts text from photos (OCR), lets you edit and translate it, and turns that text into **files you can keep offline** — audio, plain text, captions, and an ebook.

Each session is a **job** with its own ID and owner token. There is no shared database of user content: results live in a short-lived job folder on the server until you download them, then the job can expire without taking your files with it.

This repository is the maintained **v2 rewrite** of the original TexDio capstone project.

## Live demo

**[texdio.vercel.app](https://texdio.vercel.app)** runs in **demo mode** to protect free-tier Azure quotas.

### Best way to try it

1. Open the live demo
2. Click **Try with sample image** — no upload or sign-up needed
3. Wait for OCR to finish, then review the extracted text on step 2
4. Choose a voice, **Generate audio file**, then use the download row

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
| **Text-to-speech**   | Listen in-browser, then generate a downloadable WAV                         |
| **Exports**          | Text, MP3/WAV audio, SRT, EPUB, and a ZIP “download all” bundle             |
| **Responsive UI**    | Mobile-first workflow with step-by-step guidance                            |
| **Demo-safe**        | Rate limits, job TTL, owner tokens, and inactive controls for public hosting |

## How it works

1. **Upload** an image — or click **Try with sample image** on the live demo  
2. **Review** extracted text — edit, show OCR confidence, translate  
3. **Listen** (optional) — plays full speech in the browser without saving a file  
4. **Generate audio file** — writes a real WAV for that job and unlocks exports  
5. **Download** what you need — text, audio, captions, EPUB, or everything in a ZIP  

```text
Photo / paste  →  OCR or detect  →  edit / translate  →  TTS  →  your device
```

## Downloads & exports

TexDio is designed so the **result leaves the browser**. The product is not “stream forever in our app” — it is **extract → edit → speak → take the files with you**.

### Listen vs generate

| Action | What you get |
| ------ | ------------ |
| **Listen to text** | Full speech **in the browser** only. Not saved as a job file. |
| **Generate audio file** | Server writes `audio.wav` for the job → in-app player **and** the export row unlock. |

Listen and Generate **share a speech cache** when text, voice, and language match, so generating after a listen often reuses the same synthesis (no second Azure TTS call).

### What you can download

Exports appear **after Generate audio file** succeeds:

| Download | Format | Purpose |
| -------- | ------ | ------- |
| **Download text** | `.txt` | Extracted or translated text for notes and editors |
| **Download audio** | `.wav` | Offline listening (phone files, car, other apps) |
| **Download SRT** | `.srt` | Timed captions for players and accessibility tools |
| **Download EPUB** | `.epub` | Simple e-book for readers and study workflows |
| **Download all** | `.zip` | Text + audio + SRT + EPUB in one archive (primary action) |

**SRT timings** are estimated from sentence length (about 2.5 words/sec), not word-level alignment from Azure — useful for many study and accessibility cases, not broadcast-grade forced alignment.

**Share link** is separate: a short-lived public link so someone can **read** the text. It does **not** give recipients your private download URLs or owner token.

### Offline kit, temporary server

- Downloaded files live on **your device**.
- Server job folders age out (default **24 hours** in demo-oriented setups).
- Export links require the job **owner token** (sent as a query param because normal download links cannot set custom headers).

You can also **Add to Home Screen** (web app manifest + service worker shell). That makes the UI feel app-like; OCR and TTS still need the API and network.

## Tech stack

| Layer       | Technologies                                 |
| ----------- | -------------------------------------------- |
| Frontend    | React 18, Vite, CSS custom properties        |
| Backend     | Node.js 20+, Express                         |
| AI services | Azure Vision (OCR), Speech (TTS), Translator |
| Deploy      | Vercel (client, Actions after CI) + Render Free (API) |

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

Full Azure setup, production deploy, security notes, and troubleshooting: **[SETUP.md](./SETUP.md)**.

## Project structure

```
TexDio/
├── client/                 # Vite + React frontend
│   └── src/
│       ├── components/     # UI (incl. TextAudioStep + workspace)
│       ├── hooks/          # e.g. useJobWorkspace
│       ├── api/            # API client + owner-token headers
│       └── styles/         # Modular CSS
├── server/                 # Express API
│   ├── src/
│   │   ├── routes/jobs/    # Create, text, speech, exports, share
│   │   ├── services/       # Azure OCR, TTS, translate
│   │   ├── store/          # Job state (in-memory + disk)
│   │   └── middleware/     # Auth, rate limits, security headers
│   └── storage/jobs/       # Per-job files (gitignored)
├── SETUP.md
└── render.yaml
```

## API overview

Job endpoints require ownership from job creation: **`X-Job-Owner-Token`** header for JSON APIs, and an **HttpOnly owner cookie** for browser media/downloads.

| Method | Endpoint                         | Description                          |
| ------ | -------------------------------- | ------------------------------------ |
| `POST` | `/api/jobs`                      | Create job from image upload         |
| `POST` | `/api/jobs/text`                 | Create job from pasted text          |
| `POST` | `/api/jobs/url`                  | Create job from image URL            |
| `GET`  | `/api/jobs/:id`                  | Job status and text (owner required) |
| `PATCH`| `/api/jobs/:id/text`             | Save edited text                     |
| `POST` | `/api/jobs/:id/translate`        | Translate text                       |
| `POST` | `/api/jobs/:id/speech`           | Generate TTS audio file              |
| `POST` | `/api/jobs/:id/speech/listen`    | TTS for in-browser listen            |
| `GET`  | `/api/jobs/:id/audio`            | Stream generated audio               |
| `GET`  | `/api/jobs/:id/text/download`    | Download `.txt`                      |
| `GET`  | `/api/jobs/:id/srt/download`     | Download `.srt`                      |
| `GET`  | `/api/jobs/:id/epub/download`    | Download `.epub`                     |
| `GET`  | `/api/jobs/:id/download/all`     | ZIP: text + audio + SRT + EPUB       |
| `POST` | `/api/jobs/:id/share`            | Create short-lived share link        |
| `GET`  | `/api/share/:token`              | Public share payload                 |
| `GET`  | `/api/share/:token/audio`        | Shared audio (if generated)          |
| `GET`  | `/api/regions`                   | Supported languages and voices       |
| `GET`  | `/api/health`                    | Server status and demo limits        |

## What's new in v2

- Job-based pipeline — isolated per upload, no shared files
- Owner tokens — job UUID alone is not enough to read or export a session
- No database — voices and languages in static config
- Environment-based secrets — API keys never in the client bundle
- Image Analysis 4.0 OCR — current Azure Read API
- Speech cache, voice allowlisting, and export formats (text / WAV / SRT / EPUB / ZIP)

## Development

TexDio v2 was built with development assistance from **Grok Build** by **xAI**, using **Visual Studio Code** — architecture, deployment hardening, demo-mode UX, mobile layout, screenshot tooling, and docs polish.

<p align="center">
  <img src="https://img.shields.io/badge/Visual%20Studio%20Code-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="Visual Studio Code">
  <a href="https://x.ai/grok">
    <img src="https://img.shields.io/badge/Grok-xAI-000000?style=for-the-badge&logo=xai&logoColor=white" alt="Grok by xAI">
  </a>
</p>
