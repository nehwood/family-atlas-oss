#!/usr/bin/env node
/**
 * Automated PII & Secret Leak Auditor for LineageArk & Family Atlas OSS.
 * Fails non-zero if any private founder family surnames, personal Supabase refs,
 * or live API keys appear anywhere in source files.
 */
import fs from "fs";
import path from "path";

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
const IGNORE_DIRS = new Set(["node_modules", ".next", ".git", "coverage", "__pycache__"]);

const FORBIDDEN_PATTERNS = [
  { label: "Private personal surname (kiess)", re: /\bkiess\b/i },
  { label: "Private personal surname (tagliatela)", re: /\btagliatela\b/i },
  { label: "Private personal surname (delaney)", re: /\bdelaney\b/i },
  { label: "Private personal surname (flanagan)", re: /\bflanagan\b/i },
  { label: "Private personal surname (remington)", re: /\bremington\b/i },
  { label: "Private personal surname (nehemiah)", re: /\bnehemiah\b/i },
  { label: "Personal Supabase ref", re: /wewpsidgvlpbbvyzypoa/i },
  { label: "Legacy personal app URL", re: /kiess-miller-family-atlas/i },
  { label: "Personal family password", re: /AtlasSteward2026|family2026/i },
  { label: "Live Stripe secret key", re: /\bsk_live_[A-Za-z0-9]{16,}\b/ },
  { label: "Live Google API key", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
];

const findings = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else {
      // Skip self so pattern definitions don't self-flag
      if (path.basename(full) === "pii-audit.mjs") continue;
      if (/\.(png|jpg|jpeg|webp|ico|mp4|woff2?|pdf)$/i.test(entry.name)) continue;
      const content = fs.readFileSync(full, "utf8");
      for (const { label, re } of FORBIDDEN_PATTERNS) {
        if (re.test(content)) {
          findings.push({ file: path.relative(ROOT, full), label });
        }
      }
    }
  }
}

walk(ROOT);

if (findings.length > 0) {
  console.error("PII/SECRET AUDIT FAILED:");
  for (const f of findings) {
    console.error(`  - [${f.label}] ${f.file}`);
  }
  process.exit(1);
}

console.log(`PII/SECRET AUDIT PASSED: 0 leaks across ${ROOT}`);
