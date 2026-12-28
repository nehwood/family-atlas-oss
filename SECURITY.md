# Security Policy — Family Atlas

- **Cryptography:** Vault encryption uses native browser Web Crypto (`AES-256-GCM` + `PBKDF2-SHA256`, 310,000 iterations). Plaintext and Recovery Keys must never leave the client browser.
- **Privacy:** Living individuals (`<110` years without recorded death date) are automatically flagged and masked on public exports; SSN patterns are scrubbed during GEDCOM ingestion.
- **Reporting Vulnerabilities:** Email `security@lineageark.com` with steps to reproduce. Please do not open public issues for active security vulnerabilities.
