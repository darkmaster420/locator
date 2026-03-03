/**
 * Shared helpers for CF Pages Functions.
 * Workers runtime – no Node APIs, only Web Crypto + fetch.
 */

/** Constant-time string comparison via subtle crypto */
export async function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const aBuf = enc.encode(a);
  const bBuf = enc.encode(b.padEnd(a.length)); // same length
  if (aBuf.byteLength !== bBuf.byteLength) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    aBuf,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, aBuf);
  const sig2 = await crypto.subtle.sign("HMAC", key, bBuf);
  const s1 = new Uint8Array(sig);
  const s2 = new Uint8Array(sig2);
  let diff = 0;
  for (let i = 0; i < s1.length; i++) diff |= s1[i] ^ s2[i];
  return diff === 0;
}

/** Create an HMAC-SHA256 signed session token (1h expiry) */
export async function createToken(secret) {
  const expiry = Date.now() + 3600_000; // 1 hour
  const payload = `locator:${expiry}`;
  const key = await getHmacKey(secret);
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload)
  );
  const sigHex = [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${payload}:${sigHex}`;
}

/** Verify a session token */
export async function verifyToken(token, secret) {
  if (!token) return false;
  const parts = token.split(":");
  if (parts.length !== 3) return false;
  const [prefix, expiryStr, sigHex] = parts;
  if (prefix !== "locator") return false;

  const expiry = parseInt(expiryStr, 10);
  if (isNaN(expiry) || Date.now() > expiry) return false;

  const payload = `${prefix}:${expiryStr}`;
  const key = await getHmacKey(secret);
  const expectedSig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload)
  );
  const expectedHex = [...new Uint8Array(expectedSig)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return sigHex === expectedHex;
}

async function getHmacKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

/** Standard JSON response helper */
export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Parse JSON body from request */
export async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}
