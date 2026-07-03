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
```

**Important:**

- No quotes around values
- No trailing slash on the Vision endpoint
- `AZURE_SPEECH_REGION` must match the region where you created the Speech resource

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

### Common errors

| Error                     | Fix                                                            |
| ------------------------- | -------------------------------------------------------------- |
| `401 PermissionDenied`    | Wrong key, or key doesn't match the endpoint region            |
| `Vision OCR failed (404)` | Endpoint URL is wrong — use the full URL from Azure Portal     |
| `Speech token failed`     | `AZURE_SPEECH_REGION` doesn't match the Speech resource region |
| `Translator failed (401)` | Use the Translator resource key, not the Vision key            |

---

## Step 4 — Run TexDio

```bash
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:8080/api/health

### Quick test flow

1. Upload an image with clear printed text (or use the URL tab with a public image link)
2. Wait for OCR to finish — you'll advance to step 2 automatically
3. Select a language and voice — audio should generate
4. Try **Download text** and **Download audio**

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
