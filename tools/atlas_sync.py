#!/usr/bin/env python3
"""
AtlasSync — Universal Zero-Dependency Offline Cold Storage Drive Utility
=========================================================================
Pre-loaded on every LineageArk Cold Storage Drive (Windows / macOS / Linux).
Uses ONLY Python 3.9+ standard library (zero pip installs, zero internet required offline).

Commands:
  python3 atlas_sync.py pair --code DEMO-ARK --api http://localhost:3000 --dest ./my-ark-drive
  python3 atlas_sync.py verify --dest ./my-ark-drive
  python3 atlas_sync.py open --dest ./my-ark-drive
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path
from typing import Dict, Any


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def cmd_pair_and_sync(api_base: str, pairing_code: str, dest_dir: Path, device_label: str) -> int:
    dest_dir.mkdir(parents=True, exist_ok=True)
    endpoint = f"{api_base.rstrip('/')}/api/cold-drive/pair"
    payload = json.dumps(
        {
            "pairingCode": pairing_code,
            "deviceLabel": device_label,
            "includeFiles": True,
        }
    ).encode("utf-8")

    req = urllib.request.Request(
        endpoint,
        data=payload,
        headers={"Content-Type": "application/json", "User-Agent": "AtlasSync/1.0"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data: Dict[str, Any] = json.loads(resp.read().decode("utf-8"))
    except urllib.error.URLError as exc:
        print(f"[ERROR] Could not reach {endpoint}: {exc}", file=sys.stderr)
        return 1

    manifest = data.get("manifest")
    files: Dict[str, str] = data.get("files", {})
    if not manifest or not files:
        print("[ERROR] Server response missing manifest or files.", file=sys.stderr)
        return 1

    written = 0
    for rel_path, content in files.items():
        # Guard against path traversal
        safe_rel = Path(rel_path)
        if safe_rel.is_absolute() or ".." in safe_rel.parts:
            print(f"[WARN] Skipping unsafe path: {rel_path}", file=sys.stderr)
            continue
        target = dest_dir / safe_rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
        written += 1

    manifest_path = dest_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    print(f"[OK] Synced {written} files for '{manifest.get('familyName')}' into {dest_dir}")
    print(f"[OK] Manifest Root SHA-256: {manifest.get('manifestSha256')}")
    return cmd_verify(dest_dir)


def cmd_verify(dest_dir: Path) -> int:
    """Bit-rot integrity check verifying every file on disk matches manifest.json SHA-256."""
    manifest_path = dest_dir / "manifest.json"
    if not manifest_path.exists():
        print(f"[ERROR] manifest.json not found in {dest_dir}", file=sys.stderr)
        return 1

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    failures = 0
    checked = 0
    for entry in manifest.get("files", []):
        rel = entry["path"]
        expected = entry["sha256"]
        target = dest_dir / rel
        if not target.exists():
            print(f"[FAIL] Missing file: {rel}", file=sys.stderr)
            failures += 1
            continue
        actual = sha256_file(target)
        checked += 1
        if actual != expected:
            print(f"[FAIL] Bit-rot / mismatch in {rel}: expected {expected[:12]}, got {actual[:12]}", file=sys.stderr)
            failures += 1

    if failures > 0:
        print(f"[ERROR] Integrity check failed ({failures} corrupted/missing files).", file=sys.stderr)
        return 2

    print(f"[VERIFIED] All {checked} Cold Drive files passed SHA-256 bit-rot verification.")
    return 0


def cmd_open(dest_dir: Path) -> int:
    atlas_html = dest_dir / "offline-atlas.html"
    if not atlas_html.exists():
        print(f"[ERROR] {atlas_html} not found. Run 'pair' first.", file=sys.stderr)
        return 1
    webbrowser.open(atlas_html.resolve().as_uri())
    print(f"[OK] Opened offline Family Atlas in browser: {atlas_html.resolve()}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="LineageArk AtlasSync Cold Storage Drive Utility")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_pair = sub.add_parser("pair", help="Pair drive with 6-digit code & sync offline Ark")
    p_pair.add_argument("--code", required=True, help="6-character pairing code (or DEMO-ARK)")
    p_pair.add_argument("--api", default="https://lineageark.com", help="LineageArk API base URL")
    p_pair.add_argument("--dest", default="./lineageark-drive", help="Target drive mount directory")
    p_pair.add_argument("--label", default="LineageArk 32GB USB 3.0", help="Friendly device label")

    p_ver = sub.add_parser("verify", help="Verify SHA-256 bit-rot integrity of synced files")
    p_ver.add_argument("--dest", default="./lineageark-drive", help="Target drive mount directory")

    p_open = sub.add_parser("open", help="Open zero-internet Offline Family Atlas in local browser")
    p_open.add_argument("--dest", default="./lineageark-drive", help="Target drive mount directory")

    args = parser.parse_args()
    if args.cmd == "pair":
        return cmd_pair_and_sync(args.api, args.code, Path(args.dest), args.label)
    if args.cmd == "verify":
        return cmd_verify(Path(args.dest))
    if args.cmd == "open":
        return cmd_open(Path(args.dest))
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
