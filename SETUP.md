# TexDio v2 — Azure Setup Guide

This guide walks you through creating the three Azure resources TexDio needs and wiring them into `server/.env`.

All three support the **F0 (free)** tier, which is enough for development and personal use.

## Before you start

- An Azure account ([create one for free](https://azure.microsoft.com/free/))
- A credit card for identity verification (F0 usage within quotas should not charge you)

---

## Git — when GitHub and your local repo differ

This can happen if:

- You built the project locally first, then created GitHub with a **LICENSE** or **README** initial commit
- You cloned the repo on another machine and made commits in both places
- The remote has commits you do not have locally (or the other way around)

`git push` will be rejected until the histories are aligned. **Do not use `git push --force`** unless you are certain you want to overwrite what is on GitHub.

### 1. Inspect both sides

```bash
git fetch origin
git log --oneline main
echo "--- remote ---"
git log --oneline origin/main
```

Check what the remote has that you lack. A common case is a single `Initial commit` that only adds `LICENSE`.

### 2. Recommended — rebase local commits onto remote (what we used)

Use this when your local branch has the real project history and the remote only has small bootstrap commits (e.g. LICENSE). This keeps a **linear** history: remote bootstrap first, then your work on top.

```bash
git fetch origin
git rebase origin/main
git push -u origin main
```

Example result:

```
6b39fb1 chore: add Azure setup guide and connectivity check script
49bb2b3 docs: add README with setup and API overview
...
20eafa5 chore: initialize monorepo with gitignore and env template
c476657 Initial commit   ← LICENSE from GitHub
```

If Git reports conflicts during rebase, fix the files, then:

```bash
git add <resolved-files>
git rebase --continue
```

To abort and return to the pre-rebase state:

```bash
git rebase --abort
```

### 3. Alternative — merge unrelated histories

Use this if you prefer a merge commit instead of rebasing, or if rebase is awkward for your situation:

```bash
git fetch origin
git pull origin main --allow-unrelated-histories
# resolve any conflicts, then:
git add .
git commit -m "Merge remote main with local TexDio v2 history"
git push -u origin main
```

### 4. Starting fresh from GitHub on a new machine

If you only need a copy of what is already on GitHub:

```bash
git clone https://github.com/YOUR-USERNAME/TexDio.git
cd TexDio
npm run install:all
cp .env.example server/.env
# edit server/.env — then continue from Step 3 below
```

### 5. When local is behind remote (same history, extra remote commits)

If you have not diverged but simply missed pulls:

```bash
git pull --rebase origin main
git push
```

---

## Step 1 — Create Azure resources

Create **three separate resources**, each on pricing tier **Free F0**.

### 1a. Azure AI Vision (OCR)

1. Open [Create Azure AI Vision](https://portal.azure.com/#create/Microsoft.CognitiveServicesComputerVision)
2. Fill in:
   - **Subscription**: yours
   - **Resource group**: create `texdio-rg` (or use existing)
   - **Region**: e.g. `East US`, `West US 2`, or `Canada Central`
   - **Name**: e.g. `texdio-vision`
   - **Pricing tier**: **Free F0**
3. Click **Review + create** → **Create**
4. When deployed, go to the resource → **Keys and Endpoint**
5. Copy:
   - **KEY 1** → `AZURE_VISION_KEY`
   - **Endpoint** → `AZURE_VISION_ENDPOINT`  
     (looks like `https://texdio-vision.cognitiveservices.azure.com`)

### 1b. Azure AI Speech (text-to-speech)

1. Open [Create Speech resource](https://portal.azure.com/#create/Microsoft.CognitiveServicesSpeechServices)
2. Fill in:
   - **Resource group**: same as above
   - **Region**: pick one close to you (note the region name exactly)
   - **Name**: e.g. `texdio-speech`
   - **Pricing tier**: **Free F0**
3. Create the resource
4. Go to **Keys and Endpoint**
5. Copy:
   - **KEY 1** → `AZURE_SPEECH_KEY`
   - **Location/Region** → `AZURE_SPEECH_REGION`  
     (e.g. `eastus`, `westus2`, `canadacentral` — lowercase, no spaces)

### 1c. Azure Translator (text translation)

1. Open [Create Translator resource](https://portal.azure.com/#create/Microsoft.CognitiveServicesTextTranslation)
2. Fill in:
   - **Resource group**: same as above
   - **Region**: **Global** is fine for Translator
   - **Name**: e.g. `texdio-translator`
   - **Pricing tier**: **Free F0**
3. Create the resource
4. Go to **Keys and Endpoint**
5. Copy:
   - **KEY 1** → `AZURE_TRANSLATOR_KEY`
   - Set `AZURE_TRANSLATOR_REGION=global` (or the region shown in the portal)

---

## Step 2 — Wire up `server/.env`

From the project root:

```bash
cp .env.example server/.env
```

Edit `server/.env` and paste your values:

```env
PORT=8080
CLIENT_URL=http://localhost:5173

AZURE_VISION_ENDPOINT=https://<your-resource>.cognitiveservices.azure.com
AZURE_VISION_KEY=paste-vision-key-here
AZURE_VISION_API_VERSION=2023-10-01

AZURE_SPEECH_KEY=paste-speech-key-here
AZURE_SPEECH_REGION=canadacentral

AZURE_TRANSLATOR_KEY=paste-translator-key-here
AZURE_TRANSLATOR_REGION=global

# Leave DEMO_MODE=false for local development (see "Public demo mode" below)
DEMO_MODE=false
```

**Important:**

- No quotes around values
- No trailing slash on the Vision endpoint
- `AZURE_SPEECH_REGION` must match the region where you created the Speech resource
- `server/.env` is loaded from the `server/` folder even if you start Node from the project root

---

## Step 3 — Verify configuration

```bash
npm run check:azure --prefix server
```

You should see:

```
✓ AZURE_VISION_ENDPOINT: set
✓ AZURE_VISION_KEY: set
...
✓ Vision OCR: connected
✓ Speech: connected
✓ Translator: connected
```

---

## Step 4 — Run TexDio

```bash
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:8080/api/health

The Vite dev server proxies `/api/*` to port `8080`. **Both** client and server must be running (`npm run dev` starts both).

### Quick test flow

1. Click **Try with sample image** (uses a bundled PNG — one predictable OCR call)
2. Wait for OCR to finish — you'll advance to step 2 automatically
3. Select a language and voice, then **Listen to text** once
4. Click **Generate audio file** — TexDio reuses the listen cache when text and voice match (no second TTS call)
5. Try **Download text** and **Download audio**

For local dev you can also upload your own JPEG/PNG/WebP/HEIC (up to 10 MB) or paste an image URL.

---

## Performance and optimization

TexDio is designed to minimize Azure API usage and keep the demo responsive.

### What costs Azure quota

| User action | Azure service | Notes |
| ----------- | ------------- | ----- |
| Image upload / URL | Vision OCR | Highest cost per session |
| Paste text | Translator (detect language) | One call per paste |
| Change output language | Translator | One call per language change |
| Listen to text | Speech TTS | Full-text synthesis |
| Generate audio | Speech TTS | **Skipped** if same text + voice as listen |
| Preview voice (API) | Speech TTS (+ maybe translate) | Disabled in demo mode |
| Word pronunciation | Speech TTS per click | Disabled in demo mode |

### Built-in optimizations

- **Speech cache** — Listen and Generate share audio for the same text, voice, and language. The server sets `X-Speech-Cache: reused` when cache hits.
- **Translate dedupe** — Re-selecting the same target language returns the cached translation without a new API call.
- **Bundled voice preview** — The UI ships a local WAV sample (`/samples/voice-preview-en-female.wav`) so visitors can hear a voice without calling Azure.
- **Bundled sample image** — **Try with sample image** avoids users burning OCR quota on random uploads during demos.
- **10 MB upload cap** — `express-fileupload` rejects oversized images before they reach Azure.
- **3,000 character text cap in demo mode** — Keeps TTS and translation costs predictable.
- **Job TTL and cleanup** — Expired jobs are purged hourly (default 24 h) to bound disk and memory use.
- **Lazy-loaded sections** — How It Works and Use Cases load after the main workflow.
- **Client session restore** — Resumes an in-progress job from `localStorage` without re-running OCR.

### Server-side reliability

- **Azure fetch wrapper** — Network failures to Azure return **502** with a clear message instead of a generic **500**.
- **HEIC handling** — iPhone photos are converted for browser preview when possible; OCR still runs on the original file.
- **Filename sanitization** — Upload paths are normalized to prevent bad filenames from breaking storage.

---

## Security (production and demo)

These protections are enabled on the server by default:

| Control | Behavior |
| ------- | -------- |
| API keys | Only in `server/.env` — never in the client |
| CORS | Locked to `CLIENT_URL` |
| Security headers | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` |
| URL upload safety | Blocks `localhost`, private IPs, and `.local` / `.internal` hosts (SSRF) |
| JSON body limit | 256 KB |
| Trust proxy | Enabled for correct client IP behind reverse proxies |

---

## Public demo mode

Set `DEMO_MODE=true` in `server/.env` when strangers can use your deployment (portfolio site, hackathon demo, etc.). The client reads limits from `GET /api/health` and adjusts the UI automatically.

### Enable demo mode

```env
DEMO_MODE=true
CLIENT_URL=https://your-production-domain.com
```

Restart the server after changing env vars.

### Default limits (per IP, per hour)

| Variable | Default | Effect |
| -------- | ------- | ------ |
| `DEMO_MAX_OCR_PER_HOUR` | 10 | Image uploads and URL OCR |
| `DEMO_MAX_TTS_PER_HOUR` | 15 | Listen, generate, preview, word TTS |
| `DEMO_MAX_TRANSLATE_PER_HOUR` | 25 | Paste detect, translate |
| `DEMO_MAX_REQUESTS_PER_HOUR` | 120 | All `/api` requests combined |
| `DEMO_MAX_TEXT_CHARS` | 3000 | Max pasted or edited text length |
| `DEMO_MAX_STORED_JOBS` | 300 | Rejects new jobs when at capacity (503) |
| `DEMO_JOB_TTL_HOURS` | 24 | Auto-delete old jobs and files |

### Features disabled in demo mode (defaults)

| Variable | Default | What it blocks |
| -------- | ------- | -------------- |
| `DEMO_DISABLE_URL_UPLOAD` | `true` | Image URL tab and `/api/jobs/url` |
| `DEMO_DISABLE_WORD_TTS` | `true` | Tap-to-pronounce on OCR words |
| `DEMO_DISABLE_VOICE_PREVIEW_API` | `true` | Live **Preview voice** button (bundled sample still works) |

Set any `DEMO_DISABLE_*` variable to `false` if you want that feature in the demo.

### Health endpoint

```bash
curl http://localhost:8080/api/health
```

Example response with demo mode on:

```json
{
  "status": "ok",
  "version": "2.0.0",
  "demoMode": true,
  "limits": {
    "maxTextChars": 3000,
    "urlUpload": false,
    "wordPronunciation": false,
    "voicePreviewApi": false
  }
}
```

### Recommended public demo flow

Steer visitors through the lowest-cost path:

1. **Try with sample image** — one OCR call, known text length
2. **Edit text** if needed — no API cost
3. **Stay on one language** or translate once — avoid hopping the language dropdown
4. **Listen once** — one TTS call
5. **Generate audio** — reuses listen cache (no duplicate synthesis)

### Production checklist

- [ ] `DEMO_MODE=true` in `server/.env`
- [ ] `CLIENT_URL` set to your real frontend origin (no trailing slash)
- [ ] Server behind HTTPS reverse proxy (nginx, Caddy, Railway, etc.)
- [ ] Azure budget alert at ~80% of F0 quota
- [ ] Keys rotated if they were ever committed to git
- [ ] Run `npm run check:azure` on the deploy host before going live

---

## Troubleshooting

### Upload fails with 404 or 500 on `/api/jobs`

| Symptom | Likely cause | Fix |
| ------- | ------------ | --- |
| 500 on `/api/jobs` | Backend not running | Run `npm run dev` from project root (starts client **and** server) |
| 500 / generic error | Azure keys missing or wrong | `cp .env.example server/.env`, fill keys, run `npm run check:azure` |
| 502 with OCR message | Azure Vision unreachable or bad endpoint | Check `AZURE_VISION_ENDPOINT` and key in portal |
| 404 on `/api/*` | Wrong server or old v1 app on port 8080 | Use TexDio v2; confirm `http://localhost:8080/api/health` returns JSON |
| 429 | Rate limit hit (demo mode) | Wait an hour or raise `DEMO_MAX_*` limits |
| 503 | Azure not configured or demo at capacity | Run `check:azure`; purge old jobs or raise `DEMO_MAX_STORED_JOBS` |

### Verify backend directly (bypasses Vite proxy)

```bash
curl http://localhost:8080/api/health
curl -X POST http://localhost:8080/api/jobs \
  -F "file=@client/public/samples/sample.png"
```

A healthy setup returns `201` with extracted text.

### Only start the client?

`npm run dev --prefix client` is **not** enough — API calls proxy to `:8080` and will fail without the server.

---

## Free tier limits (reminder)

| Service    | F0 allowance                                       |
| ---------- | -------------------------------------------------- |
| Vision OCR | ~5,000 transactions/month (varies by feature tier) |
| Speech TTS | 500,000 neural characters/month                    |
| Translator | 2,000,000 characters/month                         |

Set a **budget alert** in Azure Portal → Cost Management if you want extra peace of mind.

---

## Optional — spending protection

1. Azure Portal → **Cost Management + Billing** → **Budgets**
2. Create a budget (e.g. $1/month) with email alerts
3. Keep resources on **F0** — never switch to S0 unless you intend to pay
