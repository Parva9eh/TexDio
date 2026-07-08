# TexDio v2

TexDio turns images of printed text into editable text and downloadable audio — built for accessibility and learning.

This is a clean rewrite of the original TexDio capstone project. This repo is the maintained version.

## What's different from v1

- **Job-based pipeline** — each upload gets its own ID; no shared file.
- **No database** — language/voice options live in static config
- **Environment variables** — API keys are protected
- **Modern stack** — Vite + React 18, Express with async/await
- **Image Analysis 4.0 OCR** — synchronous Read API (replaces deprecated v2/v3.2 endpoints)
- **Proper error handling** — the UI waits for processing to finish

## Prerequisites

- Node.js 20+
- Azure AI resources on the **F0 (free)** tier: Vision, Speech, and Translator

## Setup

See **[SETUP.md](./SETUP.md)** for Azure setup, **$0 deploy (Vercel + Render)**, demo mode, and troubleshooting.

```bash
# Install dependencies
npm run install:all

# Configure environment
cp server/.env.example server/.env
# Edit server/.env with your Azure keys (see SETUP.md)
# For Vercel deploys, also see client/.env.example (VITE_API_URL)

# Verify Azure connectivity
npm run check:azure

# Run both client and server
npm run dev
```

- Client: http://localhost:5173
- Server: http://localhost:8080

## Deployment (production)

| Service | URL placeholder |
| ------- | ---------------- |
| Client (Vercel) | `https://YOUR-APP.vercel.app` |
| API (Render) | `https://YOUR-API.onrender.com/api` |

Set `VITE_API_URL` on Vercel and `CLIENT_URL` on Render to your real URLs. See **[SETUP.md](./SETUP.md)** Step 5 for the full deploy guide.

## Usage

1. Upload an image or paste an image URL
2. Wait for OCR to extract text
3. Choose a language and voice to generate audio
4. Read the text and play or download the audio

## Project structure

```
texdio-v2/
├── client/          # Vite + React frontend
├── server/          # Express API
│   ├── src/
│   │   ├── routes/      # HTTP endpoints
│   │   ├── services/    # Azure API integrations
│   │   ├── store/       # Job state management
│   │   └── config/      # Static voice/language data
│   └── storage/jobs/    # Per-job files (gitignored)
├── server/.env.example
└── client/.env.example
```

## API

| Method | Endpoint                      | Description                         |
| ------ | ----------------------------- | ----------------------------------- |
| `POST` | `/api/jobs`                   | Create job from image upload        |
| `POST` | `/api/jobs/url`               | Create job from image URL           |
| `GET`  | `/api/jobs/:id`               | Get job status and extracted text   |
| `POST` | `/api/jobs/:id/translate`     | Translate text to a language        |
| `POST` | `/api/jobs/:id/speech`        | Generate TTS audio                  |
| `GET`  | `/api/jobs/:id/audio`         | Stream generated audio              |
| `GET`  | `/api/jobs/:id/text/download` | Download text file                  |
| `GET`  | `/api/regions`                | List supported languages and voices |
| `GET`  | `/api/health`                 | Server status and demo-mode limits  |

For public deployments, set `DEMO_MODE=true` in `server/.env` — see [Public demo mode](./SETUP.md#public-demo-mode) in SETUP.md.

## License

MIT
