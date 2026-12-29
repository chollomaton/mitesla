#!/usr/bin/env python3
"""Verify the frozen pre-delivery tree, offline. No network, writes or credentials."""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path, PurePosixPath

MANIFEST = "docs/pre-delivery/FROZEN-MANIFEST.json"
VERSION = "2026.12.29-pre-delivery-v2.14-studio"
FROZEN = "FROZEN_WAITING_FOR_VEHICLE"


def sha256(file):
    digest = hashlib.sha256()
    with file.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def safe_path(root, name):
    if not isinstance(name, str) or not name or "\\" in name:
        raise ValueError("invalid path")
    path = PurePosixPath(name)
    if path.is_absolute() or any(p in (".", "..") for p in path.parts) or path.as_posix() != name:
        raise ValueError("invalid path: " + name)
    current = root
    for part in path.parts:
        current = current / part
        if current.is_symlink():
            raise ValueError("symlink not allowed: " + name)
    return current


def verify(root):
    root = root.resolve()
    manifest = json.loads(safe_path(root, MANIFEST).read_text(encoding="utf-8"))
    if manifest.get("schemaVersion") != 1 or manifest.get("status") != FROZEN or manifest.get("appVersion") != VERSION:
        raise ValueError("incompatible frozen manifest")
    entries = manifest["files"]
    if not isinstance(entries, list) or not entries or len(entries) != manifest["fileCount"]:
        raise ValueError("invalid inventory count")
    names = set()
    errors = []
    for entry in entries:
        name = entry["path"]
        if name in names or name == MANIFEST:
            raise ValueError("duplicate or self-referential manifest entry")
        names.add(name)
        file = safe_path(root, name)
        expected = entry["sha256"]
        if not isinstance(expected, str) or not re.fullmatch(r"[a-f0-9]{64}", expected):
            raise ValueError("invalid hash: " + name)
        if not file.is_file():
            errors.append("missing: " + name)
            continue
        if file.stat().st_size != entry["bytes"] or sha256(file) != expected:
            errors.append("changed: " + name)
    required = {"app.js", "sw.js", "index.html", "pre-delivery.js", "visual-v2.css",
                "manifest.webmanifest", "backend/SOURCE-PINS.json", "docs/pre-delivery/FROZEN.md",
                "tools/pre-delivery/verify-frozen.py"}
    if not required <= names:
        raise ValueError("incomplete inventory")
    for name, variable in (("app.js", "APP_VERSION"), ("sw.js", "CACHE_VERSION")):
        file = root / name
        if file.is_file() and not re.search(r"var\s+" + variable + r"\s*=\s*['\"]" + re.escape(VERSION) + r"['\"]", file.read_text(encoding="utf-8")):
            errors.append("incorrect version: " + name)
    return {
        "status": "PASS" if not errors else "FAIL",
        "scope": "declared-file bytes only; not release authorization",
        "files": len(entries),
        "manifestSha256": sha256(root / MANIFEST),
        "errors": errors,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2])
    args = parser.parse_args()
    try:
        result = verify(args.root)
    except (OSError, ValueError, TypeError, KeyError) as error:
        print(json.dumps({"status": "FAIL", "error": str(error)}, ensure_ascii=False))
        return 1
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
