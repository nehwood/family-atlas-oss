import { createHash } from "crypto";
import type { AtlasDataset, EncryptedVaultRecord } from "@/types/atlas";
import { exportGedcom } from "@/lib/gedcom";

export interface ColdDriveFileEntry {
  path: string;
  sha256: string;
  bytes: number;
  mimeType: string;
}

export interface ColdDriveManifest {
  schemaVersion: "1.0.0";
  generatedAt: string;
  familyName: string;
  personCount: number;
  placeCount: number;
  vaultItemCount: number;
  files: ColdDriveFileEntry[];
  manifestSha256: string;
}

export function sha256Hex(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

function escapeHtmlScriptJson(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
}

/**
 * Generates a 100% self-contained, zero-CDN, zero-internet HTML Family Atlas
 * that opens in ANY web browser straight off a USB/SSD Cold Storage Drive in a grid-down outage.
 */
export function buildStandaloneOfflineAtlasHtml(dataset: AtlasDataset): string {
  const safeJson = escapeHtmlScriptJson(dataset);
  const title = dataset.familyName.replace(/</g, "&lt;");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${title} — Offline Family Atlas (Grid-Down Edition)</title>
<style>
  :root { color-scheme: dark; --bg: #0c1018; --panel: #141b29; --gold: #d4af64; --text: #f3ecdc; --muted: #98a4b8; --border: #263147; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; }
  header { padding: 28px 24px; border-bottom: 1px solid var(--border); background: #101624; }
  .badge { display: inline-block; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: var(--gold); border: 1px solid rgba(212,175,100,.4); padding: 4px 10px; border-radius: 999px; }
  h1 { font-family: Georgia, serif; margin: 10px 0 4px; font-size: 30px; }
  .sub { color: var(--muted); font-size: 14px; }
  main { max-width: 1120px; margin: 0 auto; padding: 24px; }
  .toolbar { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
  input, select { background: var(--panel); color: var(--text); border: 1px solid var(--border); padding: 10px 14px; border-radius: 8px; font-size: 14px; }
  input { flex: 1; min-width: 220px; }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 24px; }
  .stat { background: var(--panel); border: 1px solid var(--border); padding: 14px 16px; border-radius: 10px; }
  .stat strong { display: block; font-size: 24px; color: var(--gold); font-family: Georgia, serif; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 14px; }
  .card { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 16px; }
  .card h3 { margin: 0 0 4px; font-family: Georgia, serif; font-size: 18px; }
  .meta { font-size: 12px; color: var(--gold); margin-bottom: 8px; }
  .bio { font-size: 13px; color: var(--muted); margin: 8px 0 0; }
  .places { margin-top: 32px; background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 18px; }
  .places h2 { font-family: Georgia, serif; margin: 0 0 12px; font-size: 20px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--border); }
  th { color: var(--gold); font-weight: 600; }
  footer { text-align: center; padding: 28px; color: var(--muted); font-size: 12px; }
</style>
</head>
<body>
  <header>
    <div style="max-width:1120px;margin:0 auto">
      <span class="badge">Zero-Internet Offline Edition · Open AGPL-3.0 Viewer</span>
      <h1 id="fam-title"></h1>
      <div class="sub" id="fam-sub"></div>
    </div>
  </header>
  <main>
    <div class="stats" id="stats"></div>
    <div class="toolbar">
      <input id="q" placeholder="Search ancestor name, branch, occupation, or place..." />
      <select id="branch"><option value="">All Branches</option></select>
    </div>
    <div class="grid" id="people"></div>
    <section class="places">
      <h2>Ancestral Homelands &amp; Coordinates</h2>
      <table>
        <thead><tr><th>Place</th><th>Country</th><th>Coordinates</th><th>Era Context</th></tr></thead>
        <tbody id="places-body"></tbody>
      </table>
    </section>
  </main>
  <footer>LineageArk Offline Cold Storage Viewer · Zero Network Dependencies · Standard Open GEDCOM Included in /tree/family.ged</footer>
  <script>
    const DATA = ${safeJson};
    const placeMap = new Map(DATA.places.map(p => [p.id, p]));
    document.getElementById("fam-title").textContent = DATA.familyName;
    document.getElementById("fam-sub").textContent = DATA.tagline;
    document.getElementById("stats").innerHTML = [
      ["People", DATA.persons.length],
      ["Relationships", DATA.relationships.length],
      ["Historic Places", DATA.places.length],
      ["Verified Sources", DATA.sources.length]
    ].map(([l, v]) => '<div class="stat"><strong>' + v + '</strong><span>' + l + '</span></div>').join("");

    const branches = Array.from(new Set(DATA.persons.map(p => p.primaryBranch))).sort();
    const branchSel = document.getElementById("branch");
    branches.forEach(b => { const o = document.createElement("option"); o.value = b; o.textContent = b; branchSel.appendChild(o); });

    document.getElementById("places-body").innerHTML = DATA.places.map(pl =>
      '<tr><td><strong>' + pl.name + '</strong></td><td>' + pl.country + '</td><td>' +
      (pl.latitude ? pl.latitude.toFixed(3) + ', ' + pl.longitude.toFixed(3) : '—') +
      '</td><td>' + (pl.eraNotes || '') + '</td></tr>'
    ).join("");

    function render() {
      const q = document.getElementById("q").value.trim().toLowerCase();
      const br = branchSel.value;
      const filtered = DATA.persons.filter(p => {
        if (br && p.primaryBranch !== br) return false;
        if (!q) return true;
        const bp = p.birthPlaceId ? (placeMap.get(p.birthPlaceId)?.name || "") : "";
        return (p.givenName + " " + p.surname + " " + (p.occupation || "") + " " + bp + " " + (p.bioSummary || "")).toLowerCase().includes(q);
      });
      document.getElementById("people").innerHTML = filtered.map(p => {
        const span = p.isLiving ? (p.birthYear ? "Living · b. " + p.birthYear : "Living") : ((p.birthYear || "?") + " – " + (p.deathYear || "?"));
        const bp = p.birthPlaceId ? (placeMap.get(p.birthPlaceId)?.name || "") : "";
        return '<div class="card"><h3>' + p.givenName + ' ' + p.surname + '</h3>' +
          '<div class="meta">Gen ' + p.generation + ' · ' + p.primaryBranch + ' · ' + span + '</div>' +
          (bp ? '<div style="font-size:12px;color:#c7d0df">Birthplace: ' + bp + '</div>' : '') +
          (p.occupation ? '<div style="font-size:12px;color:#c7d0df">Trade: ' + p.occupation + '</div>' : '') +
          (p.bioSummary ? '<p class="bio">' + p.bioSummary + '</p>' : '') + '</div>';
      }).join("");
    }
    document.getElementById("q").addEventListener("input", render);
    branchSel.addEventListener("change", render);
    render();
  </script>
</body>
</html>`;
}

/**
 * Generates a 100% offline, open-source Web Crypto AES-256-GCM decryptor HTML tool
 * stored directly on the Cold Storage Drive so heirs can decrypt /vault/*.json
 * decades from now without internet or LineageArk servers.
 */
export function buildStandaloneOfflineVaultDecryptorHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>LineageArk — Open-Source Offline Vault Decryptor</title>
<style>
  body { font-family: system-ui, sans-serif; background: #0c1018; color: #f3ecdc; margin: 0; padding: 32px 16px; }
  .wrap { max-width: 740px; margin: 0 auto; background: #141b29; border: 1px solid #2b3750; border-radius: 12px; padding: 28px; }
  h1 { font-family: Georgia, serif; margin-top: 0; color: #e2c179; }
  label { display: block; font-size: 13px; color: #b5bfd1; margin: 14px 0 6px; font-weight: 600; }
  input, textarea, button { width: 100%; font-size: 14px; border-radius: 8px; padding: 10px 12px; box-sizing: border-box; }
  input, textarea { background: #0b0f17; color: #f3ecdc; border: 1px solid #2e3b56; font-family: ui-monospace, monospace; }
  button { margin-top: 16px; background: #c8a45c; color: #11151d; font-weight: 700; border: none; cursor: pointer; }
  pre { background: #0b0f17; border: 1px solid #2e3b56; padding: 14px; border-radius: 8px; white-space: pre-wrap; margin-top: 16px; }
</style>
</head>
<body>
  <div class="wrap">
    <h1>Offline Zero-Knowledge Vault Decryptor</h1>
    <p style="color:#9aa7bd;font-size:14px">100% offline Web Crypto (AES-256-GCM + PBKDF2-SHA256). Works on airplane mode with zero network requests.</p>
    <label>1. Paste Encrypted Vault JSON (from /vault/vault-export.json)</label>
    <textarea id="json" rows="7" placeholder='{"ciphertextB64":"...","ivB64":"...","saltB64":"...","kdfIterations":310000}'></textarea>
    <label>2. Enter Printed Recovery Key (from Recovery Key Card)</label>
    <input id="key" placeholder="ARK-XXXX-XXXX-XXXX-XXXX-XXXX" />
    <button id="go">Decrypt Locally Offline</button>
    <pre id="out">Decrypted output will appear here...</pre>
  </div>
  <script>
    function b64ToBytes(b64) {
      const bin = atob(b64); const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    document.getElementById("go").addEventListener("click", async () => {
      const out = document.getElementById("out");
      try {
        const rec = JSON.parse(document.getElementById("json").value.trim());
        const keyStr = document.getElementById("key").value.trim().toUpperCase();
        const salt = b64ToBytes(rec.saltB64);
        const iv = b64ToBytes(rec.ivB64);
        const ct = b64ToBytes(rec.ciphertextB64);
        const baseKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(keyStr), { name: "PBKDF2" }, false, ["deriveKey"]);
        const aesKey = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: rec.kdfIterations || 310000, hash: "SHA-256" }, baseKey, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
        const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aesKey, ct);
        out.textContent = new TextDecoder().decode(plain);
      } catch (err) {
        out.textContent = "Decryption failed — check Recovery Key and JSON format: " + err.message;
      }
    });
  </script>
</body>
</html>`;
}

/**
 * Builds the complete Cold Drive sync manifest with SHA-256 bit-rot verification hashes.
 */
export function buildColdDrivePackage(
  dataset: AtlasDataset,
  vaultItems: EncryptedVaultRecord[] = []
): { manifest: ColdDriveManifest; files: Record<string, string> } {
  const gedcom = exportGedcom(dataset, { maskLiving: false });
  const atlasJson = JSON.stringify(dataset, null, 2);
  const offlineAtlasHtml = buildStandaloneOfflineAtlasHtml(dataset);
  const offlineDecryptorHtml = buildStandaloneOfflineVaultDecryptorHtml();
  const vaultJson = JSON.stringify(vaultItems, null, 2);

  const files: Record<string, string> = {
    "offline-atlas.html": offlineAtlasHtml,
    "offline-vault-decryptor.html": offlineDecryptorHtml,
    "tree/family.ged": gedcom,
    "tree/atlas-data.json": atlasJson,
    "vault/vault-export.json": vaultJson,
  };

  const entries: ColdDriveFileEntry[] = Object.entries(files).map(([path, content]) => ({
    path,
    sha256: sha256Hex(content),
    bytes: Buffer.byteLength(content, "utf8"),
    mimeType: path.endsWith(".html")
      ? "text/html"
      : path.endsWith(".json")
        ? "application/json"
        : "text/plain",
  }));

  const manifestSha256 = sha256Hex(
    entries.map((e) => `${e.path}:${e.sha256}`).join("\n")
  );

  return {
    manifest: {
      schemaVersion: "1.0.0",
      generatedAt: new Date().toISOString(),
      familyName: dataset.familyName,
      personCount: dataset.persons.length,
      placeCount: dataset.places.length,
      vaultItemCount: vaultItems.length,
      files: entries,
      manifestSha256,
    },
    files,
  };
}
