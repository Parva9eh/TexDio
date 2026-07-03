import "dotenv/config";

const SAMPLE_IMAGE_URL =
  "https://learn.microsoft.com/azure/ai-services/computer-vision/media/quickstarts/presentation.png";

const checks = [];

function requireEnv(name) {
  const value = process.env[name]?.trim();
  if (!value || value.includes("<")) {
    throw new Error(`${name} is missing or still has a placeholder value`);
  }
  return value;
}

function record(name, ok, detail) {
  checks.push({ name, ok, detail });
  const icon = ok ? "✓" : "✗";
  console.log(`${icon} ${name}: ${detail}`);
}

function usesImageAnalysisV4(endpoint) {
  return endpoint.includes(".cognitiveservices.azure.com");
}

async function checkSpeech() {
  const key = requireEnv("AZURE_SPEECH_KEY");
  const region = requireEnv("AZURE_SPEECH_REGION");

  const response = await fetch(
    `https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`,
    {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": key },
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Speech token failed (${response.status}): ${body}`);
  }

  const token = await response.text();
  if (!token) throw new Error("Speech returned an empty token");
}

async function checkTranslator() {
  const key = requireEnv("AZURE_TRANSLATOR_KEY");
  const region = process.env.AZURE_TRANSLATOR_REGION?.trim() || "global";

  const response = await fetch(
    "https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&to=es",
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Ocp-Apim-Subscription-Region": region,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([{ text: "Hello" }]),
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Translator failed (${response.status}): ${body}`);
  }

  const data = await response.json();
  if (!data?.[0]?.translations?.[0]?.text) {
    throw new Error("Translator returned an unexpected response");
  }
}

async function pollReadV32(operationLocation, key) {
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise((r) => setTimeout(r, 1000));

    const response = await fetch(operationLocation, {
      headers: { "Ocp-Apim-Subscription-Key": key },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Vision poll failed (${response.status}): ${body}`);
    }

    const data = await response.json();
    if (data.status === "succeeded") {
      const text = (data?.analyzeResult?.readResults ?? [])
        .flatMap((page) => page.lines ?? [])
        .map((line) => line.text)
        .join("\n")
        .trim();
      if (!text) throw new Error("Vision OCR succeeded but returned no text");
      return;
    }
    if (data.status === "failed") {
      throw new Error("Vision OCR processing failed");
    }
  }

  throw new Error("Vision OCR timed out");
}

async function checkVisionV4(endpoint, key) {
  const apiVersion = process.env.AZURE_VISION_API_VERSION?.trim() || "2023-10-01";
  const params = new URLSearchParams({
    "api-version": apiVersion,
    features: "read",
  });

  const response = await fetch(
    `${endpoint}/imageanalysis:analyze?${params}`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url: SAMPLE_IMAGE_URL }),
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Vision OCR failed (${response.status}): ${body}`);
  }

  const data = await response.json();
  if (!data?.readResult?.content?.trim()) {
    throw new Error("Vision OCR succeeded but returned no text");
  }
}

async function checkVisionV32(endpoint, key) {
  const response = await fetch(`${endpoint}/vision/v3.2/read/analyze`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url: SAMPLE_IMAGE_URL }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Vision OCR failed (${response.status}): ${body}`);
  }

  const operationLocation = response.headers.get("Operation-Location");
  if (!operationLocation) {
    throw new Error("Vision OCR did not return an operation location");
  }

  await pollReadV32(operationLocation, key);
}

async function checkVision() {
  const key = requireEnv("AZURE_VISION_KEY");
  const endpoint = requireEnv("AZURE_VISION_ENDPOINT").replace(/\/$/, "");

  if (usesImageAnalysisV4(endpoint)) {
    await checkVisionV4(endpoint, key);
    return "connected";
  }

  await checkVisionV32(endpoint, key);
  return "connected";
}

console.log("TexDio Azure configuration check\n");

const envVars = [
  "AZURE_VISION_ENDPOINT",
  "AZURE_VISION_KEY",
  "AZURE_SPEECH_KEY",
  "AZURE_SPEECH_REGION",
  "AZURE_TRANSLATOR_KEY",
];

let envOk = true;
for (const name of envVars) {
  try {
    requireEnv(name);
    record(name, true, "set");
  } catch (err) {
    envOk = false;
    record(name, false, err.message);
  }
}

if (!envOk) {
  console.log("\nFix server/.env, then run: npm run check:azure --prefix server");
  process.exit(1);
}

console.log("\nTesting Azure services...\n");

for (const [name, fn] of [
  ["Speech", checkSpeech],
  ["Translator", checkTranslator],
]) {
  try {
    await fn();
    record(name, true, "connected");
  } catch (err) {
    record(name, false, err.message);
  }
}

try {
  const detail = await checkVision();
  record("Vision OCR", true, detail);
} catch (err) {
  record("Vision OCR", false, err.message);
}

const failed = checks.filter((c) => !c.ok);
if (failed.length) {
  console.log("\nSome checks failed. Review SETUP.md and your Azure resource settings.");
  process.exit(1);
}

console.log("\nAll checks passed. Run `npm run dev` from the project root to start TexDio.");