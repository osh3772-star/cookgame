"""Focused Roslyn compile check (no Unity launch, safe to run in parallel).

Compiles Assets/Scripts + Assets/Tests/EditMode as ONE throwaway assembly on the editor (test) profile and
fails only on diagnostics whose path matches --focus (regex, default 'World4'). Errors elsewhere (e.g. another
worker's half-applied change) are counted but ignored.
Usage:  python Tools/compile_check_focus.py [--focus REGEX] [--verbose]
"""
import argparse, glob, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EDITOR = r"C:\Program Files\Unity\Hub\Editor\6000.3.29f1\Editor\Data"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--focus", default="World4")
    ap.add_argument("--verbose", action="store_true")
    a = ap.parse_args()
    os.chdir(ROOT)
    rt = sorted(glob.glob("Library/Bee/artifacts/*/Overcooked.Runtime.rsp"))[0]
    ts = sorted(glob.glob("Library/Bee/artifacts/*/Overcooked.EditModeTests.rsp"))[0]
    rt_lines = open(rt, encoding="utf-8").read().splitlines()
    ts_lines = open(ts, encoding="utf-8").read().splitlines()
    def is_src(l): return l.startswith('"Assets/') or l.startswith("Assets/")
    opts = [l for l in ts_lines if not is_src(l) and not l.startswith(("-out:", "-refout:", "-r:"))]
    refs, seen = [], set()
    cand = [l for l in ts_lines if l.startswith("-r:")] + [l for l in rt_lines if l.startswith("-r:") and "Library/" in l]
    for l in cand:
        if re.search(r"Overcooked\.Runtime(\.ref)?\.dll", l): continue
        name = re.split(r"[\/]", l.strip('"'))[-1].strip('"').lower()
        if name in seen: continue
        seen.add(name); refs.append(l)
    srcs = [p.replace("\\", "/") for d in ("Assets/Scripts", "Assets/Tests/EditMode", "Assets/Tests/PlayMode") for p in glob.glob(d + "/**/*.cs", recursive=True)]
    tmp = tempfile.mkdtemp(prefix="oc2focus_")
    rsp = os.path.join(tmp, "f.rsp")
    with open(rsp, "w", encoding="utf-8") as f:
        f.write("\n".join(opts + refs + [f'-out:"{os.path.join(tmp, "Focus.dll")}"'] + [f'"{s}"' for s in srcs]) + "\n")
    p = subprocess.run([os.path.join(EDITOR, "NetCoreRuntime", "dotnet.exe"), os.path.join(EDITOR, "DotNetSdkRoslyn", "csc.dll"), "-nologo", "@" + rsp],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = (p.stdout or "") + (p.stderr or "")
    errors = [l for l in out.splitlines() if "error CS" in l]
    focus = [l for l in errors if re.search(a.focus, l)]
    if a.verbose: print(out)
    for l in focus: print(l)
    print(f"(errors outside focus '{a.focus}': {len(errors) - len(focus)})")
    if focus:
        print("FOCUS COMPILE FAILED"); sys.exit(1)
    print("FOCUS COMPILE OK")

if __name__ == "__main__":
    main()
