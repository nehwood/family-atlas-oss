# Family Atlas OSS (Public `AGPL-3.0` Repo) — Agent Rules

This is the **public open-source release** (`AGPL-3.0`) containing the self-hostable interactive Family Atlas, GEDCOM privacy auditor, offline Cold Storage HTML exporter, open-source Web Crypto AES-256-GCM decryptor, and `tools/atlas_sync.py`.

- Follow all umbrella rules in `../AGENTS.md` and `../.agents/rules/*.md`.
- **Zero Commercial Code:** Never copy Stripe billing, Meta Ads/CAPI, Prodigi/TrepStar secrets, or private `ops/` files into this repo.
- **Zero-CDN Offline Guarantee:** `offline-atlas.html` and `offline-vault-decryptor.html` must remain 100% self-contained with zero external network or CDN requests (must work in Airplane Mode).
- **Zero PII Guarantee:** `npm run audit:pii` must report `0` leaks on every commit. Keep all sample fixtures 100% fictional (`sample-data/mercer-family.ged`).
- Always verify `npm run typecheck && npm run lint && npm run audit:pii && npm run build` before pushing publicly.
