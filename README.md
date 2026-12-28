# Family Atlas (Open Source · AGPL-3.0)

**Own your family history forever — online, self-hosted, and offline on a grid-down USB drive.**

Family Atlas is an open-source, privacy-first genealogy workspace, GEDCOM 5.5.1/7.0 auditor, vector wall-chart studio, and **zero-internet Cold Storage HTML exporter** — built to pair cleanly with open-archive evidence-first research workflows (`genealogy-agent-skills`).

> **Don't want to self-host Docker, render 1080p AI documentaries, manage print APIs, or flash USB drives?**
> Our team runs the managed Done-For-You version — complete with custom 1080p Living Mirror films, museum-framed 18×24" trees, encrypted continuity vaults, and pre-imaged Cold Storage Drives shipped to your door — at **[lineageark.com](https://lineageark.com)**.

---

## Key Features (100% Free & Self-Hostable)
- **Interactive Multi-Generation Family Atlas:** Branch filtering, ancestor evidence dossiers, homeland coordinates, and zero-PII living-person protection (`<110` years auto-masking + SSN redaction).
- **Bidirectional GEDCOM 5.5.1 / 7.0 Import & Export:** Drop in `.ged` exports from Ancestry, FamilySearch, MyHeritage, Gramps, or Webtrees — zero vendor lock-in and zero proprietary scraping.
- **Zero-Internet Offline Cold Storage Exporter:** Export a 100% self-contained, zero-CDN `offline-atlas.html` + standard `family.ged` + `SHA-256` bit-rot verification manifest that runs in any web browser on Windows, macOS, or Linux in Airplane Mode.
- **Open-Source Offline AES-256-GCM Vault Decryptor:** Client-side Web Crypto (`PBKDF2-SHA256`, 310,000 iterations) so families can independently verify and decrypt their continuity vaults decades from now even without internet or external servers.
- **300-DPI Vector Wall Chart & Historical Sigil Previewer:** Render obsidian-and-gold or museum-parchment SVG posters right in the browser.

---

## 60-Second Quickstart

### Option 1: Local Node.js (Zero Database Required for Immediate Demo)
```bash
npm install
npm run dev
# Open http://localhost:3000
```

### Option 2: Docker Compose
```bash
docker compose up --build
# Open http://localhost:3000
```

### Option 3: Persistent Self-Hosted Postgres / Supabase
Apply `supabase/schema.sql` to your own Supabase or Postgres database and configure `.env.local` from `.env.example`.

---

## Pairing With `genealogy-agent-skills`
This open-source UI is designed to render trees researched using our evidence-first, open-archive CLI skills (NARA 1950 Census, OpenArchieven.nl, Internet Archive, HathiTrust, Wikidata, Pleiades, WikiTree with attribution). Always respect archive Terms of Service and living-person privacy laws.

## License
Licensed under **GNU AGPL-3.0** (see [`LICENSE`](./LICENSE)). Modifications deployed as a network service must share Corresponding Source under AGPL-3.0, or obtain a commercial license from LineageArk.
