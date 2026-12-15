import http from "node:http";

const PORT = Number(process.env.PORT || 10000);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://skyroute-ai.onrender.com";
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 15;
const requestLog = new Map();

function send(res, status, data, origin = "") {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": origin || ALLOWED_ORIGIN,
    "Vary": "Origin"
  });
  res.end(JSON.stringify(data));
}

function allowedOrigin(req) {
  const origin = req.headers.origin;
  return !origin || origin === ALLOWED_ORIGIN ? (origin || ALLOWED_ORIGIN) : null;
}

function isRateLimited(req) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const recent = (requestLog.get(ip) || []).filter(t => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) return true;
  recent.push(now);
  requestLog.set(ip, recent);
  return false;
}

async function readJson(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 8_000) throw new Error("Request is too large.");
  }
  return JSON.parse(body || "{}");
}

const server = http.createServer(async (req, res) => {
  const origin = allowedOrigin(req);
  if (!origin) return send(res, 403, { error: "Origin not allowed." });
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "600",
      "Vary": "Origin"
    });
    return res.end();
  }
  if (req.method === "GET" && req.url === "/health") {
    return send(res, 200, { ok: true, service: "SkyRoute AI API" }, origin);
  }
  if (req.method !== "POST" || req.url !== "/api/insights") {
    return send(res, 404, { error: "Not found." }, origin);
  }
  if (isRateLimited(req)) {
    return send(res, 429, { error: "Too many requests. Please wait a minute." }, origin);
  }
  if (!GEMINI_API_KEY) {
    return send(res, 503, { error: "AI service is not configured yet." }, origin);
  }

  try {
    const input = await readJson(req);
    const ordersToday = Number.isFinite(Number(input.ordersToday)) ? Math.max(0, Math.min(100000, Number(input.ordersToday))) : 0;
    const inProgress = Number.isFinite(Number(input.inProgress)) ? Math.max(0, Math.min(10000, Number(input.inProgress))) : 0;
    const fleetAvailability = Number.isFinite(Number(input.fleetAvailability)) ? Math.max(0, Math.min(100, Number(input.fleetAvailability))) : 0;
    const onTimeRate = Number.isFinite(Number(input.onTimeRate)) ? Math.max(0, Math.min(100, Number(input.onTimeRate))) : 0;

    const prompt = [
      "You are the assistant inside SkyRoute AI, a software-only drone-delivery management demo.",
      "Analyze only these sample dashboard metrics. Do not provide flight instructions, route instructions, or real-world operational recommendations.",
      "Return a concise, friendly summary in 3 short bullet points. Clearly treat all figures as sample/demo data.",
      "Sample metrics:",
      JSON.stringify({ ordersToday, inProgress, fleetAvailabilityPercent: fleetAvailability, onTimeRatePercent: onTimeRate })
    ].join("\n");

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 300 }
      }),
      signal: AbortSignal.timeout(25_000)
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      // Do not expose provider diagnostics or credentials to public clients.
      console.error("Gemini request failed with HTTP", response.status);
      return send(res, 502, { error: "The AI provider could not complete the request. Check the backend logs." }, origin);
    }
    const text = result.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("\n").trim();
    if (!text) return send(res, 502, { error: "The AI provider returned an empty response." }, origin);
    return send(res, 200, { insight: text, demo: true }, origin);
  } catch (error) {
    console.error("Insight request failed:", error.message);
    return send(res, 400, { error: "Could not process this request. Please try again." }, origin);
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`SkyRoute AI API listening on port ${PORT}`);
});