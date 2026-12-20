#!/usr/bin/env python3
"""
Build validated, frontend-ready corpus bundles for Neko Words.

Combines:
1. Curated B1-C1 seed packs in data/seed/ (phrasal verbs, collocations, idioms,
   multi-context examples, bilingual anti-peek articles, and Gemi catgirl offline lines).
2. Open-source raw datasets in data/raw/:
   - ECDICT full CSV (ecdict.csv or ecdict.mini.csv) -> MIT License
   - CEFR-J (A1-B2) + Octanove (C1-C2) Vocabulary Profiles -> CC BY-SA 4.0
   - Tatoeba EN-ZH parallel sentences (Tatoeba-en-zh-train.tsv.gz / tatoeba-en-zh.tsv) -> CC BY 2.0 FR

Outputs compact JSON bundles into data/dist/ and syncs to public/data/.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import json
import re
import shutil
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parents[2]
SEED_DIR = ROOT_DIR / "data" / "seed"
RAW_DIR = ROOT_DIR / "data" / "raw"
DIST_DIR = ROOT_DIR / "data" / "dist"
PUBLIC_DATA_DIR = ROOT_DIR / "public" / "data"

TOKEN_PATTERN = re.compile(r"[A-Za-z]+(?:['’-][A-Za-z]+)*|\s+|[^\w\s]+")
ZH_CHAR_RE = re.compile(r"[\u4e00-\u9fff]")

IRREGULAR_LEMMAS = {
    "took": "take", "taken": "take", "taking": "take",
    "came": "come", "coming": "come",
    "made": "make", "making": "make",
    "gave": "give", "given": "give", "giving": "give",
    "went": "go", "gone": "go", "going": "go",
    "found": "find", "finding": "find",
    "kept": "keep", "keeping": "keep",
    "held": "hold", "holding": "hold",
    "brought": "bring", "bringing": "bring",
    "thought": "think", "thinking": "think",
    "felt": "feel", "feeling": "feel",
    "became": "become", "becoming": "become",
    "began": "begin", "begun": "begin",
    "broke": "break", "broken": "break", "breaking": "break",
    "chose": "choose", "chosen": "choose",
    "drew": "draw", "drawn": "draw",
    "fell": "fall", "fallen": "fall",
    "grew": "grow", "grown": "grow",
    "knew": "know", "known": "know",
    "led": "lead", "leading": "lead",
    "lost": "lose", "losing": "lose",
    "meant": "mean", "meaning": "mean",
    "paid": "pay", "paying": "pay",
    "ran": "run", "running": "run",
    "saw": "see", "seen": "see",
    "set": "set", "setting": "set",
    "spoke": "speak", "spoken": "speak",
    "spent": "spend", "spending": "spend",
    "stood": "stand", "standing": "stand",
    "struck": "strike", "striking": "strike",
    "told": "tell", "telling": "tell",
    "understood": "understand",
    "wore": "wear", "worn": "wear",
    "wrote": "write", "written": "write",
    "caught": "catch", "catching": "catch",
    "built": "build", "building": "build",
    "driven": "drive", "drove": "drive",
    "hidden": "hide", "hid": "hide",
    "risen": "rise", "rose": "rise",
    "shown": "show", "showed": "show",
    "woven": "weave", "wove": "weave",
}


def load_json(path: Path) -> Any:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_json(path: Path, data: Any, compact: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        if compact:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(data, f, ensure_ascii=False, indent=2)


def load_cefr_map() -> dict[str, str]:
    cefr_map: dict[str, str] = {}
    for fname in ("cefrj-vocabulary-profile-1.5.csv", "octanove-vocabulary-profile-c1c2-1.0.csv"):
        fpath = RAW_DIR / fname
        if not fpath.exists():
            continue
        with open(fpath, "r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                hw = (row.get("headword") or "").strip().lower()
                lvl = (row.get("CEFR") or "").strip().upper()
                if hw and lvl in {"A1", "A2", "B1", "B2", "C1", "C2"} and hw not in cefr_map:
                    cefr_map[hw] = lvl
    return cefr_map


def parse_ecdict_exchange(exchange: str) -> list[str]:
    forms: list[str] = []
    if not exchange:
        return forms
    for part in exchange.split("/"):
        if ":" in part:
            _, form = part.split(":", 1)
            form = form.strip().lower()
            if form and form.isalpha():
                forms.append(form)
    return sorted(set(forms))


def parse_ecdict_senses(translation: str, definition: str = "") -> list[dict[str, Any]]:
    en_lines = [l.strip() for l in (definition or "").replace("\\n", "\n").splitlines() if l.strip()]
    senses = []
    for idx, line in enumerate((translation or "").replace("\\n", "\n").splitlines()):
        line = line.strip()
        if not line:
            continue
        m = re.match(r"^([a-zA-Z]+\.)\s*(.+)$", line)
        en_text = en_lines[idx] if idx < len(en_lines) else (en_lines[0] if idx == 0 and en_lines else "")
        if m:
            sense: dict[str, Any] = {"pos": m.group(1), "zh": m.group(2).strip()}
        else:
            sense = {"pos": "phr.", "zh": line}
        if en_text:
            sense["en"] = en_text[:180]
        senses.append(sense)
        if len(senses) >= 3:
            break
    return senses


def merge_ecdict(
    lexicon: list[dict[str, Any]],
    cefr_map: dict[str, str],
    max_entries: int,
) -> tuple[list[dict[str, Any]], bool, str]:
    ecdict_path = RAW_DIR / "ecdict.csv"
    source_name = "ecdict.csv"
    if not ecdict_path.exists():
        ecdict_path = RAW_DIR / "ecdict.mini.csv"
        source_name = "ecdict.mini.csv"
    if not ecdict_path.exists():
        return lexicon, False, ""

    existing_lemmas = {item["lemma"].lower() for item in lexicon}
    candidates: list[tuple[int, dict[str, Any]]] = []

    with open(ecdict_path, "r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            word = (row.get("word") or "").strip()
            lemma = word.lower()
            if not word or " " in word or len(word) < 2 or not re.match(r"^[a-zA-Z-]+$", word):
                continue
            if lemma in existing_lemmas:
                continue
            frq_raw = (row.get("frq") or "0").strip()
            bnc_raw = (row.get("bnc") or "0").strip()
            frq = int(frq_raw) if frq_raw.isdigit() else 0
            bnc = int(bnc_raw) if bnc_raw.isdigit() else 0
            tags = [t for t in (row.get("tag") or "").split() if t]
            oxford = (row.get("oxford") or "").strip() == "1"
            cefr = cefr_map.get(lemma)

            rank = frq if frq > 0 else bnc
            # Keep words that have CEFR rating, Oxford/exam tags, or high frequency
            has_exam_tag = any(t in {"cet4", "cet6", "ielts", "toefl", "gre", "ky", "gk"} for t in tags)
            if not cefr and not oxford and not has_exam_tag and (rank == 0 or rank > 15000):
                continue

            if not cefr:
                if rank > 0 and rank <= 1000:
                    cefr = "A1"
                elif rank > 0 and rank <= 2500:
                    cefr = "A2"
                elif rank > 0 and rank <= 5500:
                    cefr = "B1"
                elif rank > 0 and rank <= 10500:
                    cefr = "B2"
                elif rank > 0 and rank <= 18000:
                    cefr = "C1"
                else:
                    cefr = "C1" if has_exam_tag else "C2"

            senses = parse_ecdict_senses(row.get("translation") or "", row.get("definition") or "")
            if not senses:
                continue

            # Priority score: lower is better (CEFR-rated + high-freq + B1-C1 learner words first)
            priority = (0 if cefr_map.get(lemma) else 10000) + (0 if oxford else 2000) + (rank if rank > 0 else 25000)
            entry = {
                "id": lemma.replace("-", "_"),
                "headword": word,
                "lemma": lemma,
                "kind": "word",
                "phoneticUs": f"/{row.get('phonetic', '').strip()}/" if row.get("phonetic") else "",
                "cefr": cefr,
                "cocaRank": rank if rank > 0 else None,
                "tags": (["oxford3000"] if oxford else []) + tags,
                "inflections": parse_ecdict_exchange(row.get("exchange") or ""),
                "senses": senses,
                "collocations": [],
                "exampleIds": [],
            }
            candidates.append((priority, entry))
            existing_lemmas.add(lemma)

    candidates.sort(key=lambda x: x[0])
    chosen = [entry for _, entry in candidates[:max_entries]]
    lexicon.extend(chosen)
    print(f"[INFO] Merged {len(chosen)} open-source entries from {source_name} (scanned {len(candidates)} qualified).")
    return lexicon, True, source_name


def harvest_tatoeba_examples(
    lexicon: list[dict[str, Any]],
    examples: list[dict[str, Any]],
    max_total_examples: int,
    max_per_lexeme: int = 3,
) -> tuple[list[dict[str, Any]], int]:
    """Harvest clean EN-ZH sentences from Tatoeba TSV/TSV.GZ and map them to B1-C1 lexemes."""
    tatoeba_files = [
        RAW_DIR / "Tatoeba-en-zh-train.tsv.gz",
        RAW_DIR / "tatoeba-en-zh.tsv",
    ]
    existing_files = [p for p in tatoeba_files if p.exists() and p.stat().st_size > 1000]
    if not existing_files:
        return examples, 0

    # Target primarily B1-C2 lexemes so examples enrich intermediate/advanced reading
    target_lemma_to_id: dict[str, str] = {}
    for entry in lexicon:
        if entry["kind"] == "word" and entry["cefr"] in {"B1", "B2", "C1", "C2"} and len(entry["lemma"]) >= 4:
            target_lemma_to_id[entry["lemma"]] = entry["id"]

    per_lex_count: Counter[str] = Counter()
    for ex in examples:
        for lid in ex.get("lexemeIds", []):
            per_lex_count[lid] += 1

    seen_en: set[str] = {ex["en"].strip().lower() for ex in examples}
    added = 0
    next_id = len(examples) + 1

    def iter_pairs(path: Path):
        opener = gzip.open if path.suffix == ".gz" else open
        with opener(path, "rt", encoding="utf-8", errors="ignore") as f:
            for line in f:
                parts = line.rstrip("\n").split("\t")
                if len(parts) < 2:
                    continue
                en, zh = parts[0].strip(), parts[1].strip()
                if not en or not zh:
                    continue
                # Handle reversed columns if needed
                if ZH_CHAR_RE.search(en) and not ZH_CHAR_RE.search(zh):
                    en, zh = zh, en
                yield en, zh

    for fpath in existing_files:
        for en, zh in iter_pairs(fpath):
            if added >= max_total_examples:
                break
            en_low = en.lower()
            if en_low in seen_en:
                continue
            words = re.findall(r"[A-Za-z']+", en)
            if not (7 <= len(words) <= 24):
                continue
            if not ZH_CHAR_RE.search(zh) or len(zh) < 4:
                continue
            # Match B1-C1 target words that still need examples
            matched_ids: list[str] = []
            for w in set(w.lower() for w in words):
                lid = target_lemma_to_id.get(w)
                if lid and per_lex_count[lid] < max_per_lexeme:
                    matched_ids.append(lid)
            if not matched_ids:
                continue

            matched_ids = matched_ids[:4]
            for lid in matched_ids:
                per_lex_count[lid] += 1
            seen_en.add(en_low)

            examples.append({
                "id": f"tat_{next_id:05d}",
                "en": en,
                "zh": zh,
                "cefr": "B2" if len(words) >= 12 else "B1",
                "contextTag": "daily",
                "source": "tatoeba",
                "lexemeIds": matched_ids,
            })
            next_id += 1
            added += 1
        if added >= max_total_examples:
            break

    print(f"[INFO] Harvested {added} curated Tatoeba EN-ZH example sentences covering {len(per_lex_count)} lexemes.")
    return examples, added


def build_lookup_tables(
    lexicon: list[dict[str, Any]],
) -> tuple[dict[str, str], dict[str, str], list[tuple[list[str], str]], list[tuple[list[str], list[str], str]]]:
    lemma_to_id: dict[str, str] = {}
    inflection_to_lemma: dict[str, str] = dict(IRREGULAR_LEMMAS)
    multiword_phrases: list[tuple[list[str], str]] = []
    separable_phrases: list[tuple[list[str], list[str], str]] = []
    seen_mw: set[tuple[tuple[str, ...], str]] = set()

    def register_phrase(text: str, lid: str) -> None:
        raw_parts = [p for p in re.split(r"\s+", text.lower().strip()) if p]
        if "..." in raw_parts:
            idx = raw_parts.index("...")
            left = raw_parts[:idx]
            right = raw_parts[idx + 1 :]
            if left and right:
                separable_phrases.append((left, right, lid))
            return
        if len(raw_parts) >= 2:
            key = (tuple(raw_parts), lid)
            if key not in seen_mw:
                seen_mw.add(key)
                multiword_phrases.append((raw_parts, lid))

    for entry in lexicon:
        lid = entry["id"]
        lemma = entry["lemma"].lower().strip()
        headword = entry.get("headword", "").lower().strip()
        if "..." in headword:
            register_phrase(headword, lid)
            for form in entry.get("inflections", []):
                form_parts = form.lower().split()
                hw_parts = headword.split()
                if "..." in hw_parts and form_parts:
                    sep_idx = hw_parts.index("...")
                    if len(form_parts) >= sep_idx:
                        separable_phrases.append((form_parts[:sep_idx], hw_parts[sep_idx + 1 :], lid))
        if " " in lemma:
            register_phrase(lemma, lid)
            for form in entry.get("inflections", []):
                if " " in form:
                    register_phrase(form, lid)
        else:
            lemma_to_id[lemma] = lid
            for form in entry.get("inflections", []):
                if form.lower() not in lemma_to_id:
                    inflection_to_lemma[form.lower()] = lemma

    multiword_phrases.sort(key=lambda x: len(x[0]), reverse=True)
    return lemma_to_id, inflection_to_lemma, multiword_phrases, separable_phrases


def simple_lemmatize(word: str, lemma_to_id: dict[str, str], inflection_to_lemma: dict[str, str]) -> str:
    w = word.lower().strip("’'")
    if w in lemma_to_id:
        return w
    if w in inflection_to_lemma:
        return inflection_to_lemma[w]
    for suffix, repl in (
        ("ies", "y"),
        ("ied", "y"),
        ("ves", "f"),
        ("ing", ""),
        ("ing", "e"),
        ("ed", ""),
        ("ed", "e"),
        ("es", ""),
        ("s", ""),
        ("ly", ""),
    ):
        if len(w) > len(suffix) + 2 and w.endswith(suffix):
            cand = w[:-len(suffix)] + repl
            if cand in lemma_to_id:
                return cand
    return w


def tokenize_paragraph(
    text: str,
    lemma_to_id: dict[str, str],
    inflection_to_lemma: dict[str, str],
    multiword_phrases: list[tuple[list[str], str]],
    separable_phrases: list[tuple[list[str], list[str], str]],
) -> tuple[list[dict[str, Any]], set[str]]:
    raw_tokens = TOKEN_PATTERN.findall(text)
    tokens: list[dict[str, Any]] = []
    word_indices: list[int] = []

    for surf in raw_tokens:
        is_word = bool(re.match(r"^[A-Za-z]", surf))
        if is_word:
            lemma = simple_lemmatize(surf, lemma_to_id, inflection_to_lemma)
            tok: dict[str, Any] = {
                "surface": surf,
                "lemma": lemma,
                "isWord": True,
            }
            if lemma in lemma_to_id:
                tok["lexemeId"] = lemma_to_id[lemma]
            word_indices.append(len(tokens))
        else:
            tok = {"surface": surf, "isWord": False}
        tokens.append(tok)

    matched_word_positions: set[int] = set()
    word_lemmas = [tokens[idx]["lemma"] for idx in word_indices]
    word_surfaces = [tokens[idx]["surface"].lower() for idx in word_indices]
    phrase_counter = 0

    for i in range(len(word_indices)):
        if i in matched_word_positions:
            continue
        for phrase_parts, phrase_lexeme_id in multiword_phrases:
            plen = len(phrase_parts)
            if i + plen > len(word_indices):
                continue
            if any((i + k) in matched_word_positions for k in range(plen)):
                continue
            if all(word_surfaces[i + k] == part or word_lemmas[i + k] == part for k, part in enumerate(phrase_parts)):
                phrase_counter += 1
                group_id = f"pg_{phrase_counter}_{phrase_lexeme_id}"
                for k in range(plen):
                    matched_word_positions.add(i + k)
                    tok = tokens[word_indices[i + k]]
                    tok["lexemeId"] = phrase_lexeme_id
                    tok["phraseGroupId"] = group_id
                break

    for i in range(len(word_indices)):
        if i in matched_word_positions:
            continue
        for left_parts, right_parts, phrase_lexeme_id in separable_phrases:
            llen, rlen = len(left_parts), len(right_parts)
            if i + llen + rlen > len(word_indices):
                continue
            if not all(word_surfaces[i + k] == part or word_lemmas[i + k] == part for k, part in enumerate(left_parts)):
                continue
            matched_right = None
            for gap in range(1, 6):
                r_start = i + llen + gap
                if r_start + rlen > len(word_indices):
                    break
                between_text = "".join(t["surface"] for t in tokens[word_indices[i] : word_indices[r_start + rlen - 1] + 1])
                if any(p in between_text for p in (".", "!", "?", ";")):
                    break
                if all(word_surfaces[r_start + k] == part or word_lemmas[r_start + k] == part for k, part in enumerate(right_parts)):
                    matched_right = r_start
                    break
            if matched_right is not None:
                phrase_counter += 1
                group_id = f"pg_{phrase_counter}_{phrase_lexeme_id}"
                for pos in list(range(i, i + llen)) + list(range(matched_right, matched_right + rlen)):
                    matched_word_positions.add(pos)
                    tok = tokens[word_indices[pos]]
                    tok["lexemeId"] = phrase_lexeme_id
                    tok["phraseGroupId"] = group_id
                break

    found_lexemes = {t["lexemeId"] for t in tokens if t.get("lexemeId")}
    return tokens, found_lexemes


def main() -> int:
    parser = argparse.ArgumentParser(description="Build Neko Words corpus bundles.")
    parser.add_argument("--max-ecdict", type=int, default=12000, help="Max ECDICT entries to merge")
    parser.add_argument("--max-tatoeba", type=int, default=5000, help="Max Tatoeba EN-ZH example sentences to harvest")
    args = parser.parse_args()

    lexicon: list[dict[str, Any]] = load_json(SEED_DIR / "seed_lexicon.json")
    examples: list[dict[str, Any]] = load_json(SEED_DIR / "seed_examples.json")
    articles: list[dict[str, Any]] = load_json(SEED_DIR / "seed_articles.json")
    neko_lines: dict[str, Any] = load_json(SEED_DIR / "neko_lines.json")

    cefr_map = load_cefr_map()
    lexicon, used_ecdict, ecdict_file = merge_ecdict(lexicon, cefr_map, args.max_ecdict)
    examples, tatoeba_added = harvest_tatoeba_examples(lexicon, examples, args.max_tatoeba)

    lex_by_id = {entry["id"]: entry for entry in lexicon}
    for ex in examples:
        for lid in ex.get("lexemeIds", []):
            if lid in lex_by_id:
                ex_ids = lex_by_id[lid].setdefault("exampleIds", [])
                if ex["id"] not in ex_ids:
                    ex_ids.append(ex["id"])

    lemma_to_id, inflection_to_lemma, multiword_phrases, separable_phrases = build_lookup_tables(lexicon)

    errors: list[str] = []
    for art in articles:
        all_lexemes: set[str] = set()
        total_words = 0
        for p in art["paragraphs"]:
            if not p.get("en", "").strip() or not p.get("zh", "").strip():
                errors.append(f"Article {art['id']} paragraph {p['index']} missing en/zh text")
            if not p.get("grammarHint", "").strip():
                errors.append(f"Article {art['id']} paragraph {p['index']} missing non-spoiler grammarHint")
            tokens, found = tokenize_paragraph(p["en"], lemma_to_id, inflection_to_lemma, multiword_phrases, separable_phrases)
            p["tokens"] = tokens
            p_words = sum(1 for t in tokens if t["isWord"])
            total_words += p_words
            all_lexemes.update(found)
            for kl in p.get("keyLexemeIds", []):
                if kl not in lex_by_id:
                    errors.append(f"Article {art['id']} references unknown keyLexemeId: {kl}")
                else:
                    all_lexemes.add(kl)
        art["wordCount"] = total_words
        art["estimatedMinutes"] = max(2, round(total_words / 140))
        art["uniqueLexemeIds"] = sorted(all_lexemes)

    if errors:
        print("[ERROR] Corpus validation failed:")
        for e in errors:
            print(f"  - {e}")
        return 1

    cefr_counts = Counter(entry["cefr"] for entry in lexicon)
    kind_counts = Counter(entry["kind"] for entry in lexicon)

    manifest = {
        "schemaVersion": "0.2.0",
        "builtAt": datetime.now(timezone.utc).isoformat(),
        "stats": {
            "lexemeCount": len(lexicon),
            "lexemesByKind": dict(kind_counts),
            "lexemesByCefr": dict(cefr_counts),
            "exampleCount": len(examples),
            "tatoebaExamples": tatoeba_added,
            "articleCount": len(articles),
            "totalArticleWords": sum(a["wordCount"] for a in articles),
            "nekoLineCategories": len(neko_lines.get("categories", {})),
        },
        "sources": [
            {
                "name": "Neko Words Curated B1-C1 Seed Pack",
                "license": "Project Original",
                "included": True,
            },
            {
                "name": f"ECDICT ({ecdict_file or 'not loaded'})",
                "license": "MIT",
                "included": used_ecdict,
            },
            {
                "name": "CEFR-J & Octanove C1-C2 Vocabulary Profiles",
                "license": "CC BY-SA 4.0",
                "included": bool(cefr_map),
            },
            {
                "name": "Tatoeba EN-ZH Parallel Sentences",
                "license": "CC BY 2.0 FR",
                "included": tatoeba_added > 0,
            },
        ],
    }

    save_json(DIST_DIR / "lexicon.json", lexicon, compact=True)
    save_json(DIST_DIR / "examples.json", examples, compact=True)
    save_json(DIST_DIR / "articles.json", articles, compact=True)
    save_json(DIST_DIR / "neko_lines.json", neko_lines, compact=False)
    save_json(DIST_DIR / "manifest.json", manifest, compact=False)

    # Sync directly to public/data/ for Vite frontend
    PUBLIC_DATA_DIR.mkdir(parents=True, exist_ok=True)
    for f in DIST_DIR.glob("*.json"):
        shutil.copy2(f, PUBLIC_DATA_DIR / f.name)

    print("[SUCCESS] Built & synced Neko Words corpus bundle:")
    print(json.dumps(manifest["stats"], ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
