"""Loads corrections from a translation review spreadsheet into a locale file.

Usage:  python3 tools/import_translations.py "Afar translation review.xlsx" aa

Reads the "Afar texts" sheet (or the first sheet with a "Key" column): column A is the key, column F the
corrected text. Empty corrections are skipped. Every correction must keep the same {placeholders} as the
English, or it is rejected and listed. Keys are matched against locales/en.json, because some keys contain dots.
"""
import json, re, sys
from pathlib import Path
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent.parent / "locales"


def leaves(d, path=()):
    for k, v in d.items():
        if isinstance(v, dict):
            yield from leaves(v, path + (k,))
        else:
            yield path + (k,), v


def main(xlsx: str, lang: str) -> int:
    en = json.loads((ROOT / "en.json").read_text(encoding="utf8"))
    target_file = ROOT / f"{lang}.json"
    target = json.loads(target_file.read_text(encoding="utf8"))
    by_key = {".".join(p): (p, v) for p, v in leaves(en)}
    wb = load_workbook(xlsx, read_only=True)
    ws = next((w for w in wb.worksheets if str(w.cell(row=1, column=1).value or "").startswith("Key")), wb.worksheets[0])
    applied, rejected, unknown = 0, [], []
    for row in ws.iter_rows(min_row=2, values_only=True):
        key, fixed = (row[0] or "").strip(), row[5] if len(row) > 5 else None
        if not key or fixed is None or not str(fixed).strip():
            continue
        fixed = str(fixed).strip()
        if key not in by_key:
            unknown.append(key); continue
        path, english = by_key[key]
        if sorted(re.findall(r"\{\w+\}", english)) != sorted(re.findall(r"\{\w+\}", fixed)):
            rejected.append((key, fixed)); continue
        node = target
        for part in path[:-1]:
            node = node.setdefault(part, {})
        node[path[-1]] = fixed
        applied += 1
    target_file.write_text(json.dumps(target, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(f"Applied {applied} corrections to {target_file.name}.")
    for k, v in rejected:
        print(f"REJECTED (placeholders differ from English): {k}: {v}")
    for k in unknown:
        print(f"UNKNOWN key (not in en.json): {k}")
    return 1 if rejected or unknown else 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print(__doc__); sys.exit(2)
    sys.exit(main(sys.argv[1], sys.argv[2]))
