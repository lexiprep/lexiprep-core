#!/usr/bin/env python3
"""Snapshot simplemma 2.0.0's Romanian surface dictionary.

Downloads ``ro.plzma`` from the v2.0.0 tag, strips the xz wrapper, and writes
the front-coded byte stream (magic ``SMFC1``) as gzip next to the lemmatizer.
Runtime never downloads anything: ``src/lemmatize/romanian.ts`` reads the gzip.

Only Romanian is kept. Other languages in that revision are out of scope.
"""

from __future__ import annotations

import gzip
import hashlib
import lzma
import urllib.request
from pathlib import Path

TAG = "v2.0.0"
URL = (
    "https://raw.githubusercontent.com/adbar/simplemma/"
    f"{TAG}/simplemma/strategies/dictionaries/data/ro.plzma"
)

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src" / "lemmatize" / "data" / "ro.smfc.gz"


def main() -> None:
    print(f"GET {URL}")
    with urllib.request.urlopen(URL) as response:
        compressed = response.read()
    stream = lzma.decompress(compressed)
    if not stream.startswith(b"SMFC1"):
        raise SystemExit("decompressed bytes are not an SMFC1 stream")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_bytes(gzip.compress(stream, compresslevel=9))
    print(f"plzma  sha256 {hashlib.sha256(compressed).hexdigest()}  {len(compressed)} bytes")
    print(f"stream sha256 {hashlib.sha256(stream).hexdigest()}  {len(stream)} bytes")
    print(f"wrote {OUT.relative_to(ROOT)}  {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
