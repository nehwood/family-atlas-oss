"use client";

import { useState } from "react";
import { Upload, Download, ShieldCheck, KeyRound, GitBranch, ExternalLink } from "lucide-react";
import { DEMO_FAMILY_DATASET } from "@/lib/demo-family";
import { parseGedcom, exportGedcom } from "@/lib/gedcom";
import {
  buildStandaloneOfflineAtlasHtml,
  buildStandaloneOfflineVaultDecryptorHtml,
} from "@/lib/cold-drive-bundle";
import { InteractiveAtlasPreview } from "@/components/InteractiveAtlasPreview";
import type { AtlasDataset } from "@/types/atlas";

export default function OpenSourceHomePage() {
  const [dataset, setDataset] = useState<AtlasDataset>(DEMO_FAMILY_DATASET);
  const [maskLiving, setMaskLiving] = useState(true);
  const [status, setStatus] = useState<string>(
    "Loaded fictional Mercer · Vance · Moretti sample (0 real PII). Drop any .ged file to explore locally."
  );

  async function onUploadGed(file: File) {
    const text = await file.text();
    const res = parseGedcom(text, { maskLiving });
    setDataset(res.dataset);
    setStatus(
      `Parsed ${res.stats.personsImported} people, ${res.stats.placesExtracted} places, ${res.stats.livingMasked} living masked, ${res.stats.redactedPiiMatches} SSNs scrubbed (100% client-side).`
    );
  }

  function saveFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <header className="flex flex-col justify-between gap-4 border-b border-[#243149] pb-6 md:flex-row md:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#d6b164]/40 bg-[#141c2c] px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#d6b164]">
            <GitBranch className="h-3.5 w-3.5" />
            AGPL-3.0 Open-Source Self-Hosted Engine
          </div>
          <h1 className="mt-3 font-serif-editorial text-3xl font-bold text-[#f5eedc] sm:text-4xl">
            Family Atlas — Offline-First Heritage Workspace
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#98a6bd]">
            100% local GEDCOM parsing, living-person privacy redaction, 300-DPI wall-chart vector
            export, and zero-internet Cold Storage HTML packaging.
          </p>
        </div>

        <a
          href="https://lineageark.com"
          target="_blank"
          rel="noreferrer"
          className="btn-outline-gold inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
        >
          Want Done-For-You Films, Prints &amp; Shipped Drives? LineageArk.com
          <ExternalLink className="h-3.5 w-3.5 text-[#d6b164]" />
        </a>
      </header>

      {/* Local Toolbar */}
      <div className="archival-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="btn-gold inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs">
            <Upload className="h-4 w-4" />
            Load Local .GED File
            <input
              type="file"
              accept=".ged,.gedcom,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onUploadGed(file);
              }}
            />
          </label>

          <label className="flex items-center gap-1.5 text-xs text-[#b5c2d8] cursor-pointer">
            <input
              type="checkbox"
              checked={maskLiving}
              onChange={(e) => setMaskLiving(e.target.checked)}
              className="accent-[#d6b164]"
            />
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Mask Living (&lt;110 yrs)
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              saveFile("offline-atlas.html", buildStandaloneOfflineAtlasHtml(dataset), "text/html")
            }
            className="btn-outline-gold inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#d6b164]" />
            Export offline-atlas.html
          </button>
          <button
            type="button"
            onClick={() =>
              saveFile(
                "offline-vault-decryptor.html",
                buildStandaloneOfflineVaultDecryptorHtml(),
                "text/html"
              )
            }
            className="btn-outline-gold inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#d6b164]" />
            Export Offline Decryptor
          </button>
          <button
            type="button"
            onClick={() => saveFile("family-clean.ged", exportGedcom(dataset, { maskLiving }))}
            className="btn-outline-gold inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#d6b164]" />
            Export Privacy-Safe .GED
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-[#243149] bg-[#101724] px-4 py-2.5 text-xs text-[#c7d2e4]">
        {status}
      </div>

      <InteractiveAtlasPreview dataset={dataset} />
    </div>
  );
}
