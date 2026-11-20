import json, os

ROOT = os.getcwd()
data = json.load(open(os.path.join(ROOT, 'scratch', 'all-glbs.json'), encoding='utf-8'))

files = data['files']
cands = [f for f in files if not f['hash_duplicates']]
print(f"Total candidates: {len(cands)}")
print(f"handoff-tree unique basenames: {len(set(e['rel'].split(os.sep)[-1] for e in cands if e['src']=='handoff'))}")
print(f"submissions unique basenames: {len(set(e['rel'].split(os.sep)[-1] for e in cands if e['src']=='build/submissions'))}")

def short(p):
    # take last 3 path components
    parts = p.split(os.sep)
    return os.sep.join(parts[-3:]) if len(parts) >= 3 else p

print()
print("="*120)
print(f"{'#':<3} {'src':<14} {'rel path'}")
print("="*120)
for i, e in enumerate(cands, 1):
    print(f"{i:<3} {e['src']:<14} {short(e['rel'])}")

# Save compact list for doc generation
with open(os.path.join(ROOT, 'scratch', 'candidates-compact.json'), 'w', encoding='utf-8') as fh:
    json.dump(cands, fh, ensure_ascii=False, indent=1)
print()
print("saved compact candidates to scratch/candidates-compact.json")
