# Contributing to Family Atlas (AGPL-3.0)

Thank you for helping families own their heritage forever!

## Guardrails
1. **Zero Personal PII in Commits:** Never commit real living family trees, private photos, SSNs, or personal addresses. All sample fixtures must remain 100% fictional or verified historic public domain (`npm run audit:pii` runs in CI).
2. **Zero Commercial/Proprietary Scraping:** Contributions must only query open, public-domain, or explicitly licensed archival APIs — never scrape paywalled or login-gated genealogy websites.
3. **Offline-First Compatibility:** Any update to `offline-atlas.html` or `offline-vault-decryptor.html` must work with zero external CDN requests (100% self-contained in Airplane Mode).

## Pull Request Checklist
```bash
npm run typecheck
npm run lint
npm run audit:pii
npm run build
```
