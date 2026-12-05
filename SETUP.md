# TexDio and Texligent — Azure and xAI setup

This guide walks you through the Azure resources and the xAI key, then wiring them into `server/.env`.

TexDio uses Azure Vision, Speech, and Translator. Texligent uses Azure Vision for photos, xAI Grok to explain the text, and xAI or Azure Speech to read it aloud. Which one speaks depends on the language. The Azure resources support the **F0 (free)** tier, which is enough for development and personal use.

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
cp server/.env.example server/.env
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

### 1d. xAI (Texligent explain and Listen)

1. Open the [xAI console](https://console.x.ai/) and create an API key.
2. Put it in `XAI_API_KEY`. Do not commit the key.
3. Leave `XAI_MODEL` unset to use `grok-4.20-0309-non-reasoning`, or set it to another model name.

`npm run check:azure` does not call xAI. `npm run clarify:sample --prefix server` does, and it requires `XAI_API_KEY`.

---

## Step 2 — Wire up `server/.env`

From the project root:

```bash
cp server/.env.example server/.env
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

# Texligent. Leave XAI_MODEL unset for grok-4.20-0309-non-reasoning.
XAI_API_KEY=paste-xai-key-here
XAI_MODEL=
# Hourly cap for POST /api/clarify, per IP. Default 20.
CLARIFY_MAX_PER_HOUR=20
# Optional. Hourly cap for POST /api/clarify/speak. Unset uses CLARIFY_MAX_PER_HOUR.
# CLARIFY_SPEAK_MAX_PER_HOUR=
# Optional. Paid explain and Listen calls per UTC day, for the whole server. Unset means no daily cap.
# CLARIFY_DAILY_MAX=

# Leave DEMO_MODE=false for local development (see "Public demo mode" below)
DEMO_MODE=false

# Optional. Names only. See the sections below for what each one does.
# REDIS_URL=
# TTS_AUDIO_FORMAT=mp3
# COOKIE_SECURE=
# COOKIE_SAMESITE=
# STORAGE_ROOT=
```

**Important:**

- No quotes around values
- No trailing slash on the Vision endpoint
- `AZURE_SPEECH_REGION` must match the region where you created the Speech resource
- `server/.env` is loaded from the `server/` folder even if you start Node from the project root

**Why two env templates?**

| File | Used by | Purpose |
| ---- | ------- | ------- |
| `server/.env.example` | Express API (local + Render) | Azure keys, `XAI_API_KEY`, `XAI_MODEL`, `CLARIFY_MAX_PER_HOUR`, `CLARIFY_SPEAK_MAX_PER_HOUR`, `CLARIFY_DAILY_MAX`, `JOBS_ENABLED`, `CLIENT_URL`, `DEMO_MODE` |
| `client/.env.example` | Vite (Vercel) | `VITE_API_URL` — baked in at build time |

Local dev does not need `client/.env` — Vite proxies `/api` to `localhost:8080`.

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

## Step 4 — Run locally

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

### Texligent on the same servers

Open [http://localhost:5173/?texligent](http://localhost:5173/?texligent). The hostname `texligent` also selects this mode. There is no env flag.

1. Paste a short letter, or upload a photo of text.
2. Choose a language and run the explanation. That calls `POST /api/clarify`. A photo goes to Azure Vision, then the words go to xAI Grok.
3. Click **Listen**. That calls `POST /api/clarify/speak`. xAI or Azure Speech reads the explanation aloud, depending on the language.

A photo is sent to Azure and is not stored. The words are sent to xAI and are not stored. Listen sends the explanation to xAI, or to Azure. Texligent does not create a job or a share link. That matches the in-app Privacy text.

---

## Step 5 — Deploy for $0 (Vercel + Render Free)

Host the **client** on Vercel and the **API** on Render’s **Free** web service. Azure stays on **F0** (Steps 1–3). Total hosting cost: **$0**.

```
Browser → YOUR-APP.vercel.app           (React static site)
       → YOUR-API.onrender.com/api     (Express + Azure keys)
```

### What you get (and tradeoffs)

| Piece | Host | Cost | Caveat |
| ----- | ---- | ---- | ------ |
| Frontend | Vercel Hobby | $0 | — |
| API | Render **Free** | $0 | Spins down after **15 min** idle; wake-up takes ~**1 min** |
| Azure AI | F0 | $0 in quota | Set a budget alert anyway |
| Job files on Render | Ephemeral | $0 | Lost on redeploy/spin-down — OK with `DEMO_MODE` + 24h TTL |

Do **not** use Render **Starter** ($7) unless you need always-on. For a hobby portfolio, Free is enough.

---

### 5a — Deploy the API on Render (Free)

1. Push the repo to GitHub.
2. Sign in at [render.com](https://render.com) → **New** → **Web Service** → connect the repo.  
   (Optional: **New** → **Blueprint** if you want Render to read `render.yaml` from the repo root.)
3. Configure:

| Setting | Value |
| ------- | ----- |
| **Name** | e.g. `texdio-api` |
| **Root Directory** | `server` |
| **Runtime** | Node |
| **Build Command** | `npm ci && npm test && npm run typecheck` |
| **Start Command** | `npm start` |
| **Instance type** | **Free** |

That build command is a **safety net**: if unit tests or typecheck fail, Render will not ship the new API version.

4. **Environment** → add variables (use your real Azure values):

```env
CLIENT_URL=https://texligent.vercel.app,https://texdio.vercel.app

AZURE_VISION_ENDPOINT=https://<your-resource>.cognitiveservices.azure.com
AZURE_VISION_KEY=...
AZURE_VISION_API_VERSION=2023-10-01
AZURE_SPEECH_KEY=...
AZURE_SPEECH_REGION=canadacentral
AZURE_TRANSLATOR_KEY=...
AZURE_TRANSLATOR_REGION=global

# Texligent. Set these in the dashboard. Do not commit the key.
# Whether they are already set on the live service is unknown from this repo.
XAI_API_KEY=...
XAI_MODEL=
CLARIFY_MAX_PER_HOUR=20
# CLARIFY_SPEAK_MAX_PER_HOUR=
# CLARIFY_DAILY_MAX=

DEMO_MODE=true
```

Use a placeholder Vercel URL first if needed; update `CLIENT_URL` after Vercel deploys, then **Manual Deploy** the API again.

5. **Settings** → **Health Check Path** → `/api/health`
6. Deploy. Copy the public URL, e.g. `https://YOUR-API.onrender.com`

**Verify the API:**

```bash
curl https://YOUR-API.onrender.com/api/health
curl -X POST https://YOUR-API.onrender.com/api/jobs \
  -F "file=@client/public/samples/sample.png"
```

Expect `demoMode: true` and `201` with extracted text. The first request after idle may be slow while Render wakes the service.

**Avoid surprise charges on Render:** do not add a payment method unless you want overage billing. Free tier services suspend when bandwidth limits are hit instead of charging.

---

### 5b — Deploy the client on Vercel

1. Sign in at [vercel.com](https://vercel.com) → **Add New** → **Project** → import the same GitHub repo.
2. Configure:

| Setting | Value |
| ------- | ----- |
| **Root Directory** | `client` |
| **Framework Preset** | Vite |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |

`client/vercel.json` is included (SPA routing for `/share/:token`, security headers).

3. **Environment Variables**:

| Name | Value | Environments |
| ---- | ----- | ------------ |
| `VITE_API_URL` | `https://YOUR-API.onrender.com/api` | Production **and** Preview |

Replace with your real Render URL. **No trailing slash.** Redeploy after changing this — Vite bakes it in at build time.

4. Deploy. Open `https://YOUR-APP.vercel.app` → **Try with sample image**.

5. Update Render `CLIENT_URL` with your real Vercel URL if you used a placeholder, then redeploy the API.

---

### 5c — Deploy only after green CI (recommended)

GitHub Actions, Vercel, and Render all react to `git push` **independently** unless you connect them. A red CI job does **not** stop deploys by default.

#### Render (best option): **Auto-Deploy → After CI Checks Pass**

Render can natively wait for GitHub check runs before deploying:

1. Render service → **Settings** → **Build & Deploy**
2. Set **Auto-Deploy** to **After CI Checks Pass** (not “On Commit”)
3. Keep the build command that runs tests (safety net):

   `npm ci && npm test && npm run typecheck`

**How Render treats checks**

| Situation | Render deploys? |
| --------- | --------------- |
| All GitHub checks **success** / **neutral** / **skipped** | Yes |
| **Any** check **fails** | No |
| **Zero** checks detected for the commit | No |

Your Actions workflow jobs (`Server unit tests + typecheck`, `Client production build`, `Playwright E2E`, etc.) appear as checks on the commit. If server tests fail, Render will **not** start that deploy.

**Do not also use a deploy hook for the same service** while Auto-Deploy is “After CI Checks Pass” — you can get two deploys (Render’s wait-for-CI *and* the hook). Prefer the dashboard option alone for the API.

Optional extra: keep the Actions deploy job’s `RENDER_DEPLOY_HOOK_URL` **unset** so only Render’s native gate runs.

#### Vercel (client): GitHub Actions after green CI (this project)

This project is set up so **Git does not build the client**; **Actions deploys production only when CI is green**.

##### 1. Ignored Build Step → **Don’t Build Anything**

Vercel’s project UI may not show a single “Auto-Deploy Off” switch. Use **Settings → Git → Ignored Build Step**:

| Choice | Effect |
| ------ | ------ |
| **Don’t Build Anything** | Every Git-triggered build is skipped (recommended for Actions-only production) |
| **Custom / bash** with `exit 0` | Same as “don’t build” (exit **0** = skip; exit **1** = continue — Vercel’s inverted rule) |
| Skip only `main` | Allow PR previews from Git; skip production branch (custom script) |

**Configured for this project:** **Don’t Build Anything** — pushes to GitHub do **not** create Vercel deployments. Production updates come only from the CI **Deploy production** job.

##### 2. GitHub Actions secrets

Repo → **Settings** → **Secrets and variables** → **Actions**:

| Secret | Where to get it |
| ------ | ---------------- |
| `VERCEL_TOKEN` | [vercel.com/account/tokens](https://vercel.com/account/tokens) → Create |
| `VERCEL_ORG_ID` | After `vercel link` in `client/`: `.vercel/project.json` → `orgId` |
| `VERCEL_PROJECT_ID` | Same file → `projectId` (or Project → Settings → General) |

Local one-time:

```bash
cd client
npx vercel login
npx vercel link   # select existing TexDio client project
cat .vercel/project.json
```

Keep Production env **`VITE_API_URL`** set on the Vercel project (Actions uses `vercel pull --environment=production`).

##### 3. Green CI → Actions deploys

On **push to `main`**, after these jobs succeed:

- Server unit tests + typecheck  
- Client production build  
- Playwright E2E  

…**Deploy production (green CI only)** runs from `client/`:

```bash
vercel pull --yes --environment=production --token=…
vercel build --prod --token=…
vercel deploy --prebuilt --prod --token=…
```

If any CI job fails, that deploy job is **skipped** and production stays on the last good release.

##### Vercel alternative: Deployment Checks (Git still builds)

If you prefer Git to build but only **promote** after CI, use **[Deployment Checks](https://vercel.com/docs/deployment-checks)** instead of “Don’t Build Anything”, and require the three CI jobs above (not the Deploy job). Do **not** combine “Don’t Build Anything” with relying on Deployment Checks for the same gate — pick one path.

#### What happens on each push to `main` (this project’s setup)

```text
push to main
  → GitHub Actions: tests + typecheck + client build + e2e
  → Vercel Git: Ignored Build Step = Don’t Build Anything → no Git deploy
  → Render: After CI Checks Pass → waits for GitHub checks

  any CI job red
    → Render: no deploy
    → Actions Deploy job: skipped → no Vercel production update

  all CI green
    → Render: deploys that commit
    → Actions Deploy job: vercel build + deploy --prod
```

Pull requests run CI only (Actions production deploy does not run for PRs).

#### Branch `clarify` and Texligent

Texligent is the client on branch `clarify`. Open it locally at `http://localhost:5173/?texligent`, or on a host whose name starts with `texligent`. The live client is [https://texligent.vercel.app](https://texligent.vercel.app). It calls `https://texdio.onrender.com/api`. The Render service name in `render.yaml` is `texdio`.

CI also runs on a push to `clarify`. The Actions production Vercel deploy does not. It runs only on a push to `main`. How texligent.vercel.app is built from `clarify` is unknown. Vercel and Render hosting regions are unknown. A staging URL is unknown.

#### Checklist (gated deploy)

- [x] Vercel **Ignored Build Step = Don’t Build Anything**
- [x] GitHub secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
- [ ] Render **Auto-Deploy = After CI Checks Pass**
- [ ] Render build command includes `npm test` + `npm run typecheck`
- [ ] Leave `RENDER_DEPLOY_HOOK_URL` **empty** unless Auto-Deploy is fully **No** and you use hooks on purpose
- [ ] Confirm a green `main` CI run shows **Deploy production (green CI only)** succeeding
---

### 5d — $0 deploy checklist

- [ ] Azure F0 keys on Render (never in git or Vercel)
- [ ] `DEMO_MODE=true` on Render
- [ ] `CLIENT_URL` lists exact origins, such as `https://texligent.vercel.app` and `https://texdio.vercel.app`
- [ ] `VITE_API_URL` on Vercel ends with `/api`
- [ ] `/api/health` returns 200 on Render
- [ ] Sample upload returns 201 on Render
- [ ] Azure budget alert configured
- [ ] Expect ~1 min delay on first visit after the API has been idle
- [ ] Deploy gated on green CI — section **5c** (Vercel: Don’t Build Anything + Actions secrets; Render: After CI Checks Pass)

---

### 5e — Local production smoke test (optional)

Simulate Vercel + Render routing before deploying:

```bash
# Terminal 1
cd server && npm start

# Terminal 2
cd client
VITE_API_URL=http://localhost:8080/api npm run build
VITE_API_URL=http://localhost:8080/api npm run preview
```

Open http://localhost:5173 and run the sample image flow.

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

- **Speech cache** — Listen and Generate share audio for the same text, voice, and language (`X-Speech-Cache: reused` on hits).
- **Speech STS token cache** — Azure Speech access tokens are reused for ~9 minutes instead of per request.
- **Streamed media responses** — Audio and image files are streamed from disk (not fully buffered).
- **Translate dedupe** — Re-selecting the same target language returns the cached translation without a new API call.
- **Bundled voice preview** — The UI ships a local sample so visitors can hear a voice without calling Azure.
- **Bundled sample image** — **Try with sample image** avoids users burning OCR quota on random uploads during demos.
- **10 MB upload cap** — `express-fileupload` rejects oversized images before they reach Azure.
- **50,000 character hard text cap** (3,000 in demo mode) — Protects Translator/TTS cost in all environments.
- **Job TTL and cleanup** — Expired jobs are purged hourly (default 24 h); capacity hits also trigger purge.
- **Lazy-loaded sections** — How It Works and Use Cases load after the main workflow.
- **Client session restore** — Resumes an in-progress job from `sessionStorage` (job id + owner token) without re-running OCR.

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
| Job owner token | Created with each job; returned in JSON and stored as HttpOnly cookie `texdio_own_<jobId>` |
| Owner auth | JSON/mutating APIs: `X-Job-Owner-Token` header **or** owner cookie. Media/export GETs: same (browsers rely on cookie + `credentials: "include"`). No query-string secrets. |
| Upload allowlist | Image extension + MIME check before OCR (JPEG, PNG, WebP, HEIC, BMP, TIFF, GIF). |
| Voice / language allowlist | Speech routes accept only configured Azure neural voices and matching locales (SSML injection defense) |
| Share token redaction | `shareToken` is returned only from `POST /api/jobs/:id/share`, never from job GET |
| CORS | Locked to `CLIENT_URL` |
| Security headers | nosniff, frame deny, referrer, permissions, CSP (`default-src 'none'`), COOP/CORP; HSTS in production |
| URL upload safety | Blocks `localhost`, private IPv4/IPv6, and `.local` / `.internal` hosts |
| JSON body limit | 256 KB |
| Trust proxy | Enabled for correct client IP behind reverse proxies |

### Job access model

Jobs are not multi-user accounts. Knowing a job UUID alone is **not** enough.

| Path | How ownership is proven |
| ---- | ----------------------- |
| JSON APIs (GET job, translate, speech, share, …) | `X-Job-Owner-Token` header and/or HttpOnly `texdio_own_<jobId>` cookie |
| Media & export GETs (audio, image, text, SRT, EPUB, ZIP) | Same header or cookie — the SPA uses plain URLs so the browser sends the cookie |
| Scripts / smoke / API tools | Prefer the `X-Job-Owner-Token` header (cookies are browser-oriented) |

Raw `?ownerToken=` (or any HMAC `exp`/`sig` query) is **not** accepted. Long-lived secrets never appear in download URLs or server access logs as query params.

Public **share** links use a separate short-lived `shareToken` and may stream shared audio via `GET /api/share/:token/audio`.

Job metadata is written to `storage/jobs/<id>/job.json` and **restored on server restart** until TTL expiry. Rate limits are **in-process** by default; set `REDIS_URL` to share limits (and a job/share index) across instances.

### Smoke test

With the API running locally:

```bash
npm run smoke
# or: npm run smoke --prefix server
```

### Optional Redis (multi-instance)

Set `REDIS_URL` (e.g. `redis://localhost:6379`) to share **rate limits** and a **job metadata index** across API instances. Disk under `storage/jobs` remains the file source of truth (use a shared volume if you run multiple nodes).

Without `REDIS_URL`, rate limits and job maps stay in-process (fine for a single Render free instance).

### Owner cookies

Job creation sets an **HttpOnly** cookie `texdio_own_<jobId>` (and still returns `ownerToken` in JSON for header-based tools). The SPA uses `credentials: "include"`. For cross-site deploys (Vercel + Render), cookies use `SameSite=None; Secure` when `NODE_ENV=production` (override with `COOKIE_SECURE` / `COOKIE_SAMESITE`).

### TTS audio format

Default is **MP3** (`audio-16khz-32kbitrate-mono-mp3`). Set `TTS_AUDIO_FORMAT=wav` for 16 kHz WAV instead.

### Typecheck & E2E

```bash
npm run typecheck          # server TypeScript pure modules
npm run test:e2e           # Playwright (mocked API; starts dev servers)
```

---

## Public demo mode

Set `DEMO_MODE=true` in `server/.env` when strangers can use your deployment (portfolio site, hackathon demo, etc.). The client reads limits from `GET /api/health` and adjusts the UI automatically.

### Enable demo mode

```env
DEMO_MODE=true
CLIENT_URL=https://texligent.vercel.app,https://texdio.vercel.app
```

On Render, set these in the dashboard **Environment** tab and redeploy. Locally, restart the server after changing `server/.env`.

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
| `CLARIFY_MAX_PER_HOUR` | 20 | Explain (`POST /api/clarify`), per IP. This applies whether or not `DEMO_MODE` is true. |
| `CLARIFY_SPEAK_MAX_PER_HOUR` | same as explain | Listen (`POST /api/clarify/speak`), per IP. Unset uses `CLARIFY_MAX_PER_HOUR`. |
| `CLARIFY_DAILY_MAX` | unset | Paid explain and Listen calls per UTC day, for the whole server. Unset means no daily cap. |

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

### Production checklist (Vercel + Render Free)

See **Step 5c** for the full list. Minimum:

- [ ] `DEMO_MODE=true` on Render
- [ ] `CLIENT_URL` on Render matches your Vercel origin(s)
- [ ] `VITE_API_URL` on Vercel points to `https://<your-api>.onrender.com/api`
- [ ] Production deploys only after green CI (section **5c**)
- [ ] Vercel: Don’t Build Anything + `VERCEL_*` GitHub secrets
- [ ] Azure budget alert at ~80% of F0 quota
- [ ] Keys rotated if they were ever committed to git

---

## Troubleshooting

### Upload fails with 404 or 500 on `/api/jobs`

| Symptom | Likely cause | Fix |
| ------- | ------------ | --- |
| 500 on `/api/jobs` | Backend not running | Run `npm run dev` from project root (starts client **and** server) |
| 500 / generic error | Azure keys missing or wrong | `cp server/.env.example server/.env`, fill keys, run `npm run check:azure` |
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

### Production: CORS error in the browser

Render `CLIENT_URL` must list exact origins. A wildcard is ignored. In demo mode, `https://texligent.vercel.app` and `https://texdio.vercel.app` are allowed as well. Redeploy the API after changing env vars.

### Production: API 404 or “check VITE_API_URL”

`VITE_API_URL` on Vercel must be your Render URL ending in `/api`. Redeploy **Vercel** after changing it (build-time variable).

### Production: HTTP 405 on `/jobs` or `/jobs/text`

**405 Method Not Allowed** almost always means the browser POSTed to the **Vercel static site**, not the Render API.

1. Vercel → Project → **Settings → Environment Variables** → Production:  
   `VITE_API_URL` = `https://YOUR-API.onrender.com/api` (no trailing slash after `/api`)
2. Redeploy the client (push to `main` so CI runs `scripts/ci-deploy-vercel.sh`, or deploy manually).  
   The deploy script now **fails** if `VITE_API_URL` is missing or not absolute, and checks that the API host appears in the built JS.
3. Hard-refresh the demo (or clear site data) so an old service-worker/shell is not reused.
4. Confirm in DevTools → Network that create-job requests go to **`*.onrender.com`**, not `*.vercel.app`.

### Production: Upload very slow or times out

Render Free spun down after 15 minutes idle. Wait ~1 minute and retry, or hit `/api/health` first to wake the service. This is normal on the free tier.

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
