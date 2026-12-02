#!/usr/bin/env python3
"""Generate the runtime Japanese string table from strings-jp.csv.

The CSV in this folder is the source of truth for the Japanese
localization. Keys in the generated table are the Korean runtime format
strings (interpolation holes converted to positional {i[,align][:format]}),
values are the Japanese runtime format strings converted the same way, so
Oc2Loc can localize a whole interpolated message with one lookup +
string.Format.

Output: unity/Overcooked2URP/Assets/Resources/Loc/strings-ja.json

Run:  python3 tools/localization/gen_strings_ja.py
"""
import csv, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(HERE, 'strings-jp.csv')
OUT_PATH = os.path.normpath(os.path.join(
    HERE, '..', '..', 'unity', 'Overcooked2URP', 'Assets', 'Resources', 'Loc', 'strings-ja.json'))

HANGUL = re.compile(r'[\u1100-\u11FF\uAC00-\uD7A3]')

# --- template parsing (source form: raw literal content, holes as {expr}) ---

def read_hole(s, i):
    n = len(s)
    dp = db = dc = 0
    j = i + 1
    start = j
    while j < n:
        ch = s[j]
        if ch == '"':
            j += 1
            while j < n:
                if s[j] == '\\': j += 2; continue
                if s[j] == '"': j += 1; break
                j += 1
            continue
        if ch == "'":
            j += 1
            while j < n:
                if s[j] == '\\': j += 2; continue
                if s[j] == "'": j += 1; break
                j += 1
            continue
        if ch == '(': dp += 1
        elif ch == ')': dp -= 1
        elif ch == '[': db += 1
        elif ch == ']': db -= 1
        elif ch == '{': dc += 1
        elif ch == '}':
            if dc == 0 and dp == 0 and db == 0:
                return s[start:j], j - i + 1
            dc -= 1
        j += 1
    raise ValueError('unterminated hole in %r' % s[:80])

def parse_template(tpl):
    segs = []
    text = []
    i, n = 0, len(tpl)
    while i < n:
        ch = tpl[i]
        if ch == '\\':
            text.append(tpl[i:i+2]); i += 2; continue
        if ch == '{':
            if i + 1 < n and tpl[i+1] == '{':
                text.append('{{'); i += 2; continue
            if text: segs.append(('text', ''.join(text))); text = []
            hole, used = read_hole(tpl, i)
            segs.append(('hole', hole))
            i += used
            continue
        if ch == '}' and i + 1 < n and tpl[i+1] == '}':
            text.append('}}'); i += 2; continue
        text.append(ch); i += 1
    if text: segs.append(('text', ''.join(text)))
    return segs

def split_hole(hole):
    dp = db = dc = 0
    comma = colon = -1
    i, n = 0, len(hole)
    while i < n:
        ch = hole[i]
        if ch == '"':
            i += 1
            while i < n:
                if hole[i] == '\\': i += 2; continue
                if hole[i] == '"': i += 1; break
                i += 1
            continue
        if ch == "'":
            i += 1
            while i < n:
                if hole[i] == '\\': i += 2; continue
                if hole[i] == "'": i += 1; break
                i += 1
            continue
        if ch == '(': dp += 1
        elif ch == ')': dp -= 1
        elif ch == '[': db += 1
        elif ch == ']': db -= 1
        elif ch == '{': dc += 1
        elif ch == '}': dc -= 1
        elif ch == ',' and dp == 0 and db == 0 and dc == 0 and comma < 0 and colon < 0:
            comma = i
        elif ch == ':' and dp == 0 and db == 0 and dc == 0 and colon < 0:
            colon = i
        i += 1
    if comma >= 0 and colon >= 0:
        return hole[:comma], hole[comma+1:colon], hole[colon+1:]
    if comma >= 0:
        return hole[:comma], hole[comma+1:], None
    if colon >= 0:
        return hole[:colon], None, hole[colon+1:]
    return hole, None, None

_ESCAPES = {'n': '\n', 't': '\t', 'r': '\r', '\\': '\\', '"': '"', "'": "'",
            '0': '\0', 'a': '\a', 'b': '\b', 'f': '\f', 'v': '\v'}

def unescape(text):
    out = []
    i, n = 0, len(text)
    while i < n:
        c = text[i]
        if c == '\\' and i + 1 < n:
            nx = text[i+1]
            if nx in _ESCAPES:
                out.append(_ESCAPES[nx]); i += 2; continue
            if nx == 'u':
                out.append(chr(int(text[i+2:i+6], 16))); i += 6; continue
            if nx == 'U':
                out.append(chr(int(text[i+2:i+10], 16))); i += 10; continue
            if nx == 'x':
                j = i + 2; h = ''
                while j < n and len(h) < 4 and text[j] in '0123456789abcdefABCDEF':
                    h += text[j]; j += 1
                out.append(chr(int(h, 16))); i = j; continue
            out.append(nx); i += 2; continue
        out.append(c); i += 1
    return ''.join(out)

def to_runtime_format(tpl):
    segs = parse_template(tpl)
    out = []
    exprs = []
    for kind, val in segs:
        if kind == 'text':
            out.append(unescape(val))
        else:
            expr, align, fmt = split_hole(val)
            idx = len(exprs)
            exprs.append(expr)
            piece = '{' + str(idx)
            if align is not None: piece += ',' + align
            if fmt is not None: piece += ':' + fmt
            piece += '}'
            out.append(piece)
    return ''.join(out), exprs

def hole_meta(tpl):
    metas = []
    for kind, val in parse_template(tpl):
        if kind == 'hole':
            _, align, fmt = split_hole(val)
            metas.append((align, fmt))
    return metas

# --- generation ---

def main():
    rows = list(csv.DictReader(open(CSV_PATH, encoding='utf-8-sig')))
    entries = {}
    problems = []
    for r in rows:
        ko = r['ko'].replace('\r\n', '\\n').replace('\n', '\\n').replace('\r', '\\r')
        ja = r['ja'].replace('\r\n', '\\n').replace('\n', '\\n').replace('\r', '\\r')
        key, ko_exprs = to_runtime_format(ko)
        val, ja_exprs = to_runtime_format(ja)
        if len(ko_exprs) != len(ja_exprs):
            problems.append(f"{r['key']}: hole count ko={len(ko_exprs)} ja={len(ja_exprs)}")
            continue
        if hole_meta(ko) != hole_meta(ja):
            problems.append(f"{r['key']}: hole align/format mismatch")
            continue
        ja_text_only = ''.join(v for k, v in parse_template(ja) if k == 'text')
        if HANGUL.search(ja_text_only):
            problems.append(f"{r['key']}: Hangul remains in ja text")
            continue
        if key in entries and entries[key] != val:
            problems.append(f"{r['key']}: duplicate key with different ja")
            continue
        entries[key] = val
    if problems:
        print("PROBLEMS:")
        for p in problems: print(" ", p)
        sys.exit(1)
    data = {'entries': [{'k': k, 'v': entries[k]} for k in sorted(entries)]}
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print(f"wrote {len(entries)} entries -> {OUT_PATH}")

if __name__ == '__main__':
    main()
