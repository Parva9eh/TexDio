# Texligent

**Texligent** explains a photo or pasted text in plain language. It is built on **TexDio**, which turns a photo of printed text into editable text, speech, and files you can keep. Both live in this repo.

<p align="center">
  <a href="https://texligent.vercel.app"><img src="https://img.shields.io/badge/Texligent-texligent.vercel.app-0F5257?style=for-the-badge" alt="Texligent live demo"></a>
  <a href="https://texdio.vercel.app"><img src="https://img.shields.io/badge/TexDio-texdio.vercel.app-1a237e?style=for-the-badge" alt="TexDio live demo"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-26+-339933?style=flat-square&logo=node.js" alt="Node.js 26+">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react" alt="React 18">
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite" alt="Vite 6">
  <img src="https://img.shields.io/badge/Azure-AI_F0-0078D4?style=flat-square&logo=microsoftazure" alt="Azure AI F0">
  <img src="https://img.shields.io/badge/xAI-Grok-000000?style=flat-square" alt="xAI Grok">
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

<p align="center"><em>The picture above is the TexDio demo. Click it to open texdio.vercel.app.</em></p>

---

## How Texligent works

Texligent is the plain-language explainer on branch `clarify`. It takes a photo of text or pasted words. Azure AI Vision reads a photo. xAI Grok writes a structured explanation. The default model is `grok-4.20-0309-non-reasoning`. Set `XAI_MODEL` to use another one. Dates and amounts stay in the original words.

1. Open Texligent. Locally that is [http://localhost:5173/?texligent](http://localhost:5173/?texligent).
2. Add a photo (JPEG, PNG, WebP, GIF, or HEIC) or paste the text.
3. Azure AI Vision reads a photo. Pasted text skips OCR.
4. xAI Grok writes the explanation in the language you chose. The quoted lines stay in the letter's own words.
5. **Listen** speaks the explanation.

```text
Photo or paste  →  Azure OCR (photos only)  →  xAI Grok  →  plain language
Listen          →  xAI TTS, or Azure Speech, depending on the language
```

The mode is chosen only in the client, in `initialProductMode()` in `client/src/App.jsx`. A hostname that starts with `texligent`, or a query key `texligent` (for example `/?texligent`), selects Texligent. Anything else is TexDio.

Texligent does not create a job, an account, or a share link. A photo is sent to Microsoft Azure to be read and is not stored. The words are sent to xAI Grok and are not stored. Listen sends the explanation to xAI, or to Azure. That matches the in-app Privacy text. There is no formal privacy policy beyond that text.

## TexDio

TexDio is a full-stack web app that extracts text from photos (OCR), lets you edit and translate it, and turns that text into **files you can keep offline** — audio, plain text, captions, and an ebook.

Each session is a **job** with its own ID and owner token. There is no shared database of user content: results live in a short-lived job folder on the server until you download them, then the job can expire without taking your files with it.

This repository is the maintained **v2 rewrite** of the original TexDio capstone project.

## TexDio live demo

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

## TexDio features

|                      |                                                                              |
| -------------------- | ---------------------------------------------------------------------------- |
| **OCR**              | Azure Image Analysis 4.0 — extract text from photos (JPEG, PNG, WebP, HEIC)  |
| **Edit & translate** | Fix OCR mistakes, translate to supported languages                           |
| **Text-to-speech**   | Listen in-browser, then generate a downloadable MP3                          |
| **Exports**          | Text, MP3/WAV audio, SRT, EPUB, and a ZIP “download all” bundle              |
| **Responsive UI**    | Mobile-first workflow with step-by-step guidance                             |
| **Demo-safe**        | Rate limits, job TTL, owner tokens, and inactive controls for public hosting |

## How TexDio works

1. **Upload** an image — or click **Try with sample image** on the live demo
2. **Review** extracted text — edit, show OCR confidence, translate
3. **Listen** (optional) — plays full speech in the browser without saving a file
4. **Generate audio file** — writes an MP3 for that job and unlocks exports
5. **Download** what you need — text, audio, captions, EPUB, or everything in a ZIP

```text
Photo / paste  →  OCR or detect  →  edit / translate  →  TTS  →  your device
```

## TexDio downloads and exports

TexDio is designed so the **result leaves the browser**. The product is not “stream forever in our app” — it is **extract → edit → speak → take the files with you**.

### Listen vs generate

| Action                  | What you get                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------ |
| **Listen to text**      | Full speech **in the browser** only. Not saved as a job file.                        |
| **Generate audio file** | Server writes `audio.mp3` for the job → in-app player **and** the export row unlock. Set `TTS_AUDIO_FORMAT=wav` to write `audio.wav` instead. |

Listen and Generate **share a speech cache** when text, voice, and language match, so generating after a listen often reuses the same synthesis (no second Azure TTS call).

### What you can download

Exports appear **after Generate audio file** succeeds:

| Download           | Format  | Purpose                                                   |
| ------------------ | ------- | --------------------------------------------------------- |
| **Download text**  | `.txt`  | Extracted or translated text for notes and editors        |
| **Download audio** | `.mp3`  | Offline listening (phone files, car, other apps). `.wav` when `TTS_AUDIO_FORMAT=wav`. |
| **Download SRT**   | `.srt`  | Timed captions for players and accessibility tools        |
| **Download EPUB**  | `.epub` | Simple e-book for readers and study workflows             |
| **Download all**   | `.zip`  | Text + audio + SRT + EPUB in one archive (primary action) |

**SRT timings** are estimated from sentence length (about 2.5 words/sec), not word-level alignment from Azure — useful for many study and accessibility cases, not broadcast-grade forced alignment.

**Share link** is separate: a short-lived public link so someone can **read** the text. It does **not** give recipients your private download URLs or owner token.

### Offline kit, temporary server

- Downloaded files live on **your device**.
- Server job folders age out (default **24 hours** in demo-oriented setups).
- Export links require the job **owner token**. The browser sends it in an HttpOnly cookie. JSON calls can send `X-Job-Owner-Token`. The token is not put in the URL.

You can also **Add to Home Screen** (web app manifest + service worker shell). That makes the UI feel app-like; OCR and TTS still need the API and network.

## Tech stack

| Layer       | Technologies                                                                     |
| ----------- | -------------------------------------------------------------------------------- |
| Frontend    | React 18, Vite 6, plain CSS                                                      |
| Backend     | Node.js 26+, Express. No user-content database on the clarify path.              |
| AI services | Azure AI Vision, Speech, and Translator. xAI Grok for explanations, and xAI TTS. |
| Deploy      | Client on Vercel. API on Render Free. `render.yaml` service name `texdio`.       |

## Quick start

**Prerequisites:** Node.js 26+. Azure AI resources on the **F0 (free)** tier (Vision, Speech, Translator). An xAI key for Texligent explain and Listen.

```bash
npm run install:all

cp server/.env.example server/.env
# Add Azure keys and XAI_API_KEY — see SETUP.md
# Optional: XAI_MODEL (default grok-4.20-0309-non-reasoning)

npm run check:azure
npm run dev
```

`npm run check:azure` checks Azure only. It does not check xAI. Open [http://localhost:5173/?texligent](http://localhost:5173/?texligent) for Texligent, or [http://localhost:5173](http://localhost:5173) for TexDio.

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
│       ├── components/     # UI, including ClarifyLetter.jsx and TextAudioStep
│       ├── hooks/          # e.g. useJobWorkspace
│       ├── api/            # API client + owner-token headers
│       └── styles/         # Modular CSS, including clarify.css
├── server/                 # Express API
│   ├── src/
│   │   ├── routes/         # clarify.js, plus jobs/ for the TexDio pipeline
│   │   ├── services/       # clarifyService.js, clarifySpeech.js, Azure OCR, TTS, translate
│   │   ├── store/          # Job state (in-memory + disk)
│   │   └── middleware/     # Auth, rate limits, security headers
│   └── storage/jobs/       # Per-job files (gitignored)
├── SETUP.md
└── render.yaml
```

## API overview

Texligent endpoints do not use a job or an owner token. Job endpoints require ownership from job creation: **`X-Job-Owner-Token`** header for JSON APIs, and an **HttpOnly owner cookie** for browser media/downloads. The server mounts both groups.

| Method  | Endpoint                      | Description                          |
| ------- | ----------------------------- | ------------------------------------ |
| `POST`  | `/api/clarify`                | Explain a photo or pasted text       |
| `POST`  | `/api/clarify/speak`          | Speak an explanation (Listen)        |
| `POST`  | `/api/jobs`                   | Create job from image upload         |
| `POST`  | `/api/jobs/text`              | Create job from pasted text          |
| `POST`  | `/api/jobs/url`               | Create job from image URL            |
| `GET`   | `/api/jobs/:id`               | Job status and text (owner required) |
| `PATCH` | `/api/jobs/:id/text`          | Save edited text                     |
| `POST`  | `/api/jobs/:id/translate`     | Translate text                       |
| `POST`  | `/api/jobs/:id/speech`        | Generate TTS audio file              |
| `POST`  | `/api/jobs/:id/speech/listen` | TTS for in-browser listen            |
| `GET`   | `/api/jobs/:id/audio`         | Stream generated audio               |
| `GET`   | `/api/jobs/:id/text/download` | Download `.txt`                      |
| `GET`   | `/api/jobs/:id/srt/download`  | Download `.srt`                      |
| `GET`   | `/api/jobs/:id/epub/download` | Download `.epub`                     |
| `GET`   | `/api/jobs/:id/download/all`  | ZIP: text + audio + SRT + EPUB       |
| `POST`  | `/api/jobs/:id/share`         | Create short-lived share link        |
| `GET`   | `/api/share/:token`           | Public share payload                 |
| `GET`   | `/api/share/:token/audio`     | Shared audio (if generated)          |
| `GET`   | `/api/regions`                | Supported languages and voices       |
| `GET`   | `/api/health`                 | Server status and demo limits        |

## What's new in v2

- Job-based pipeline — isolated per upload, no shared files
- Owner tokens — job UUID alone is not enough to read or export a session
- No database — voices and languages in static config
- Environment-based secrets — API keys never in the client bundle
- Image Analysis 4.0 OCR — current Azure Read API
- Speech cache, voice allowlisting, and export formats (text / MP3 / SRT / EPUB / ZIP)

## Tests and CI

```bash
cd server && npm test && npm run typecheck
cd e2e && npm test
```

The client package has no test script. CI builds it instead. Playwright uses a mocked API. CI runs on a push to `main` or `clarify`, and on pull requests to `main`. The production Vercel deploy job runs only on a push to `main`.

## Development

TexDio v2 was built with development assistance from **Grok Build** by **xAI**, using **Visual Studio Code** — architecture, deployment hardening, demo-mode UX, mobile layout, screenshot tooling, and docs polish.

<p align="center">
  <img src="https://img.shields.io/badge/Visual%20Studio%20Code-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="Visual Studio Code">
  <a href="https://x.ai/grok">
    <img src="https://img.shields.io/badge/Grok-xAI-000000?style=for-the-badge&logo=xai&logoColor=white" alt="Grok by xAI">
  </a>
</p>
