#!/usr/bin/env python3
"""Restore full-size binary assets (fonts, images, screenshots).

The GitHub connector used to publish this repository only accepts UTF-8 text,
so the 686 binary files are stored as a base64 zip in assets-archive/ with a
SHA-256 manifest. This script decodes and extracts them at their original
paths, verifying every file. It is a no-op when the assets are already present
(e.g. after they are uploaded as real binary files).
"""
import base64
import hashlib
import io
import os
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCHIVE = os.path.join(ROOT, "assets-archive")


def main() -> int:
    manifest_path = os.path.join(ARCHIVE, "MANIFEST.sha256")
    entries = []
    for line in open(manifest_path, encoding="utf-8"):
        sha, size, rel = line.split(None, 2)
        entries.append((sha, int(size), rel.strip()))

    missing = [
        rel for sha, size, rel in entries
        if not (os.path.isfile(os.path.join(ROOT, rel))
                and os.path.getsize(os.path.join(ROOT, rel)) == size)
    ]
    if not missing:
        print(f"assets: all {len(entries)} binary files present")
        return 0

    chunks = sorted(
        f for f in os.listdir(ARCHIVE) if f.startswith("assets.zip.b64.")
    )
    if not chunks:
        print("assets: archive chunks missing", file=sys.stderr)
        return 1
    raw = base64.b64decode(
        "".join(open(os.path.join(ARCHIVE, c)).read() for c in chunks)
    )
    extra = os.path.join(ARCHIVE, "thmanyah.zip.b64")
    extra_raw = base64.b64decode(open(extra).read()) if os.path.isfile(extra) else None
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        ez = zipfile.ZipFile(io.BytesIO(extra_raw)) if extra_raw else None
        for sha, size, rel in entries:
            data = z.read(rel) if rel in z.namelist() else ez.read(rel)
            if len(data) != size or hashlib.sha256(data).hexdigest() != sha:
                print(f"assets: checksum mismatch {rel}", file=sys.stderr)
                return 1
            dest = os.path.join(ROOT, rel)
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with open(dest, "wb") as fh:
                fh.write(data)
    print(f"assets: restored {len(entries)} binary files (SHA-256 verified)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
