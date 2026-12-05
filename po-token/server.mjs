import http from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const PROVIDER_PORT = Number(process.env.PROVIDER_PORT || 4416);
const MAX_CONCURRENT = Math.max(1, Number(process.env.MAX_CONCURRENT || 4));
const PROVIDER_URL = `http://127.0.0.1:${PROVIDER_PORT}`;
const PROVIDER_MAIN = path.join(
  __dirname,
  "vendor",
  "bgutil-ytdlp-pot-provider",
  "server",
  "build",
  "main.js"
);

let activeRequests = 0;
let shuttingDown = false;

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type"
  });
  res.end(body);
}

async function waitForProvider() {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (shuttingDown) throw new Error("Provider stopped during startup");
    try {
      const response = await fetch(`${PROVIDER_URL}/ping`, {
        signal: AbortSignal.timeout(2000)
      });
      if (response.ok) return;
    } catch {}
    await delay(1000);
  }
  throw new Error("BGUtils provider did not become ready");
}

async function readJson(req, maxBytes = 256 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const error = new Error("Request body too large");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Invalid JSON body");
    error.statusCode = 400;
    throw error;
  }
}

function validatePayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Body must be a JSON object";
  }

  const allowed = new Set(["content_binding", "challenge", "bypass_cache"]);
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) return `Unsupported field: ${key}`;
  }

  if (body.content_binding !== undefined &&
      (typeof body.content_binding !== "string" || body.content_binding.length > 4096)) {
    return "content_binding must be a string of at most 4096 characters";
  }

  if (body.challenge !== undefined &&
      (typeof body.challenge !== "string" || body.challenge.length > 200 * 1024)) {
    return "challenge must be a string of at most 204800 characters";
  }

  if (body.bypass_cache !== undefined && typeof body.bypass_cache !== "boolean") {
    return "bypass_cache must be a boolean";
  }

  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "access-control-max-age": "600"
    });
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, {
      ok: true,
      service: "melissa-po-token-api",
      provider: "bgutil-ytdlp-pot-provider",
      active_requests: activeRequests,
      max_concurrent: MAX_CONCURRENT
    });
    return;
  }

  if (req.method !== "POST" || url.pathname !== "/get_pot") {
    sendJson(res, 404, { error: "Not found" });
    return;
  }

  if (!req.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
    sendJson(res, 415, { error: "Content-Type must be application/json" });
    return;
  }

  if (activeRequests >= MAX_CONCURRENT) {
    sendJson(res, 429, { error: "Service is busy; retry shortly" });
    return;
  }

  activeRequests++;
  try {
    const body = await readJson(req);
    const validationError = validatePayload(body);
    if (validationError) {
      sendJson(res, 400, { error: validationError });
      return;
    }

    const upstream = await fetch(`${PROVIDER_URL}/get_pot`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000)
    });

    const responseText = await upstream.text();
    res.writeHead(upstream.status, {
      "content-type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*"
    });
    res.end(responseText);
  } catch (error) {
    if (res.headersSent || res.destroyed) return;
    sendJson(res, error.statusCode || 502, {
      error: error.statusCode ? error.message : "PO Token provider unavailable"
    });
  } finally {
    activeRequests--;
  }
});

const provider = spawn(process.execPath, [
  PROVIDER_MAIN,
  "--host",
  "127.0.0.1",
  "--port",
  String(PROVIDER_PORT)
], { stdio: "inherit" });

provider.on("error", (error) => {
  console.error("Failed to start BGUtils provider:", error);
  process.exitCode = 1;
});

provider.on("exit", (code, signal) => {
  if (!shuttingDown) {
    console.error(`BGUtils provider exited (code=${code}, signal=${signal})`);
    server.close();
    process.exitCode = code || 1;
  }
});

async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  server.close();
  provider.kill("SIGTERM");
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

try {
  await waitForProvider();
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Melissa PO Token API listening on port ${PORT}`);
  });
} catch (error) {
  console.error(error.message);
  provider.kill("SIGTERM");
  process.exitCode = 1;
}
