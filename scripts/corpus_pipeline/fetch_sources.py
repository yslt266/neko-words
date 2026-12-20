#!/usr/bin/env python3
"""
Download open-source English-Chinese linguistic datasets into data/raw/.

Supported sources:
- ECDICT full SQLite release (MIT): https://github.com/skywind3000/ECDICT
- CEFR-J (A1-B2) & Octanove (C1-C2) Vocabulary Profiles (CC BY-SA 4.0)
- Tatoeba EN-ZH parallel sentences (CC BY 2.0 FR via HuggingFace mirror)
"""

from __future__ import annotations

import argparse
import gzip
import shutil
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT_DIR / "data" / "raw"

SOURCES = {
    "ecdict": {
        "url": "https://github.com/skywind3000/ECDICT/releases/download/1.0.28/ecdict-sqlite-28.zip",
        "filename": "ecdict-sqlite-28.zip",
        "extract_zip": True,
        "license": "MIT License - skywind3000/ECDICT",
    },
    "cefr": {
        "url": "https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/cefrj-vocabulary-profile-1.5.csv",
        "filename": "cefrj-vocabulary-profile-1.5.csv",
        "license": "CC BY-SA 4.0 - CEFR-J / Open Language Profiles",
    },
    "cefr_c": {
        "url": "https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/octanove-vocabulary-profile-c1c2-1.0.csv",
        "filename": "octanove-vocabulary-profile-c1c2-1.0.csv",
        "license": "CC BY-SA 4.0 - Octanove C1-C2 / Open Language Profiles",
    },
    "tatoeba": {
        "url": "https://huggingface.co/datasets/sentence-transformers/parallel-sentences/resolve/main/Tatoeba/Tatoeba-en-zh-dev.tsv.gz",
        "filename": "Tatoeba-en-zh-dev.tsv.gz",
        "extract_gz": "tatoeba-en-zh.tsv",
        "license": "CC BY 2.0 FR - Tatoeba Project",
    },
}


def download_file(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    print(f"[FETCH] Downloading {url}")
    req = urllib.request.Request(url, headers={"User-Agent": "NekoWordsCorpusPipeline/0.2"})
    with urllib.request.urlopen(req, timeout=120) as resp, open(dest, "wb") as out:
        shutil.copyfileobj(resp, out)
    size_mb = dest.stat().st_size / (1024 * 1024)
    print(f"[OK] Saved to {dest.relative_to(ROOT_DIR)} ({size_mb:.2f} MB)")


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch open-source corpus datasets for Neko Words.")
    parser.add_argument("--ecdict", action="store_true", help="Download full ECDICT SQLite release")
    parser.add_argument("--cefr", action="store_true", help="Download CEFR-J (A1-B2) + Octanove (C1-C2) CSVs")
    parser.add_argument("--tatoeba", action="store_true", help="Download Tatoeba EN-ZH parallel sentences")
    parser.add_argument("--all", action="store_true", help="Download all datasets")
    args = parser.parse_args()

    selected = []
    if args.all or (not args.ecdict and not args.cefr and not args.tatoeba):
        selected = ["ecdict", "cefr", "cefr_c", "tatoeba"]
    else:
        if args.ecdict:
            selected.append("ecdict")
        if args.cefr:
            selected.extend(["cefr", "cefr_c"])
        if args.tatoeba:
            selected.append("tatoeba")

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    for key in selected:
        meta = SOURCES[key]
        dest = RAW_DIR / meta["filename"]
        if dest.exists() and dest.stat().st_size > 10_000:
            print(f"[SKIP] Already present: {dest.relative_to(ROOT_DIR)}")
        else:
            try:
                download_file(meta["url"], dest)
            except Exception as exc:
                print(f"[WARN] Failed to download {key}: {exc}", file=sys.stderr)
                continue

        if meta.get("extract_zip") and dest.exists():
            print(f"[EXTRACT] Unzipping {dest.name} ...")
            with zipfile.ZipFile(dest, "r") as zf:
                zf.extractall(RAW_DIR)
            print("[OK] Extracted ZIP contents into data/raw/")

        if meta.get("extract_gz") and dest.exists():
            out_path = RAW_DIR / str(meta["extract_gz"])
            print(f"[EXTRACT] Gunzipping {dest.name} -> {out_path.name} ...")
            with gzip.open(dest, "rb") as fin, open(out_path, "wb") as fout:
                shutil.copyfileobj(fin, fout)
            print(f"[OK] Extracted {out_path.relative_to(ROOT_DIR)} ({out_path.stat().st_size / 1024:.1f} KB)")

    print("\nDataset fetch finished. Run build_corpus.py next.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
