/**
 * Zero-Knowledge Client-Side Cryptography for the LineageArk Document Reference Vault.
 *
 * Uses standard Web Crypto API (AES-256-GCM + PBKDF2-SHA256 at 310,000 iterations).
 * Runs identically in modern browsers and Node.js 22+ with ZERO external crypto dependencies.
 * Plaintext documents and Recovery Keys NEVER leave the user's device.
 */

export const VAULT_KDF_ITERATIONS = 310_000;

export interface EncryptedPayload {
  ciphertextB64: string;
  ivB64: string;
  saltB64: string;
  kdfIterations: number;
  keyFingerprint: string;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Ambiguity-free Base32 (no 0/O/1/I)

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates a high-entropy human-transcribable 100-bit Recovery Key:
 * Example: ARK-7K9P-M4XQ-2V8N-W6RT-9C3H
 */
export function generateRecoveryKey(): string {
  const random = new Uint8Array(20);
  globalThis.crypto.getRandomValues(random);
  const groups: string[] = [];
  for (let g = 0; g < 5; g++) {
    let chunk = "";
    for (let j = 0; j < 4; j++) {
      chunk += ALPHABET[random[g * 4 + j] % ALPHABET.length];
    }
    groups.push(chunk);
  }
  return `ARK-${groups.join("-")}`;
}

export async function computeKeyFingerprint(recoveryKey: string): Promise<string> {
  const normalized = recoveryKey.trim().toUpperCase();
  const data = new TextEncoder().encode(`lineageark-fp-v1:${normalized}`);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 6)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `FP-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

async function deriveAesKey(
  recoveryKey: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const normalized = recoveryKey.trim().toUpperCase();
  const rawKey = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(normalized),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    rawKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptVaultText(
  plaintext: string,
  recoveryKey: string,
  iterations = VAULT_KDF_ITERATIONS
): Promise<EncryptedPayload> {
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);

  const key = await deriveAesKey(recoveryKey, salt, iterations);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    encoded
  );

  return {
    ciphertextB64: toBase64(new Uint8Array(cipherBuffer)),
    ivB64: toBase64(iv),
    saltB64: toBase64(salt),
    kdfIterations: iterations,
    keyFingerprint: await computeKeyFingerprint(recoveryKey),
  };
}

export async function decryptVaultText(
  payload: Pick<EncryptedPayload, "ciphertextB64" | "ivB64" | "saltB64" | "kdfIterations">,
  recoveryKey: string
): Promise<string> {
  const salt = fromBase64(payload.saltB64);
  const iv = fromBase64(payload.ivB64);
  const ciphertext = fromBase64(payload.ciphertextB64);

  const key = await deriveAesKey(recoveryKey, salt, payload.kdfIterations);
  const plainBuffer = await globalThis.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  return new TextDecoder().decode(plainBuffer);
}

/**
 * Generates a clean, printable HTML Recovery Key Card intended to be printed
 * and stored inside a home safe or tucked into the Cold Storage Drive case.
 */
export function buildPrintableRecoveryCardHtml(params: {
  familyName: string;
  recoveryKey: string;
  keyFingerprint: string;
  issuedDateIso: string;
}): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>LineageArk — Physical Vault Recovery Key Card</title>
<style>
  body { font-family: Georgia, serif; background: #f7f4ec; color: #16181d; margin: 0; padding: 32px; }
  .card { max-width: 680px; margin: 0 auto; background: #fffdf8; border: 2px solid #9c7b38; padding: 32px 36px; border-radius: 10px; }
  .eyebrow { font-family: system-ui, sans-serif; font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #8c6a24; font-weight: 700; }
  h1 { margin: 8px 0 4px; font-size: 26px; }
  .key-box { margin: 24px 0; padding: 18px; background: #141821; color: #f6e7c1; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 22px; letter-spacing: 0.08em; text-align: center; border-radius: 8px; }
  .meta { font-family: system-ui, sans-serif; font-size: 13px; color: #475061; line-height: 1.6; }
  .warn { margin-top: 20px; padding: 14px; background: #fff7e6; border-left: 4px solid #b8860b; font-family: system-ui, sans-serif; font-size: 12px; color: #523b08; line-height: 1.5; }
  @media print { body { background: #fff; padding: 0; } .card { box-shadow: none; } }
</style>
</head>
<body>
  <div class="card">
    <div class="eyebrow">LineageArk · Zero-Knowledge Recovery Card</div>
    <h1>${esc(params.familyName)} — Family Vault Key</h1>
    <div class="meta">Issued: ${esc(params.issuedDateIso.slice(0, 10))} · Key Fingerprint: <strong>${esc(params.keyFingerprint)}</strong> · Cipher: AES-256-GCM (PBKDF2-SHA256, 310,000 rounds)</div>
    <div class="key-box">${esc(params.recoveryKey)}</div>
    <div class="meta">
      <strong>How Heirs Use This Card (Online or Grid-Down Offline):</strong>
      <ol>
        <li>Plug the LineageArk Cold Storage Drive into any Windows, macOS, or Linux computer (no internet required).</li>
        <li>Open <code>offline-vault-decryptor.html</code> directly in any web browser and select the encrypted file in <code>/vault/</code>.</li>
        <li>Enter the exact Recovery Key above to decrypt copies of wills, safe locations, executor instructions, and family letters.</li>
      </ol>
    </div>
    <div class="warn">
      <strong>IMPORTANT LEGAL &amp; SECURITY NOTICE:</strong> LineageArk never stores this key and cannot recover lost keys. Store this card in a fireproof home safe or with your estate attorney. Digital files in this vault are encrypted reference copies and continuity instructions — keep legally signed wet-ink originals of wills and trusts in secure physical custody per your state's probate laws.
    </div>
  </div>
</body>
</html>`;
}
