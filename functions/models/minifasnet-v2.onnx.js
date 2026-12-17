const MODEL_URL = "https://huggingface.co/garciafido/minifasnet-v2-anti-spoofing-onnx/resolve/d29c87568ca9b5662da803b10f217c4db20b142b/minifasnet_v2.onnx";
const EXPECTED_BYTES = 1744116;
const EXPECTED_SHA256 = "d7b3cd9ba8a7ceb13baa8c4720902e27ca3112eff52f926c08804af6b6eecc7b";

export async function onRequest({ request }) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  try {
    const upstream = await fetch(MODEL_URL, {
      method: "GET",
      redirect: "follow",
      headers: { Accept: "application/octet-stream", "User-Agent": "Cabravier-Liveness-Model-Loader" },
      cf: { cacheTtl: 86400, cacheEverything: true }
    });

    if (!upstream.ok) {
      return new Response("Upstream model download failed (HTTP " + upstream.status + ").", {
        status: 502,
        headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    const bytes = await upstream.arrayBuffer();
    if (bytes.byteLength !== EXPECTED_BYTES) {
      return new Response("Model integrity check failed: unexpected file size.", {
        status: 502,
        headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const actual = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("");
    if (actual !== EXPECTED_SHA256) {
      return new Response("Model integrity check failed: SHA-256 mismatch.", {
        status: 502,
        headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    const headers = {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(EXPECTED_BYTES),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff"
    };
    return new Response(request.method === "HEAD" ? null : bytes, { status: 200, headers });
  } catch (error) {
    return new Response("Model proxy failed: " + (error?.message || String(error)), {
      status: 502,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}
