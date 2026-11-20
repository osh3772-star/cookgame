import json, os

ROOT = os.getcwd()
cands = json.load(open(os.path.join(ROOT, 'scratch', 'all-glbs.json'), encoding='utf-8'))['files']
cands = [f for f in cands if not f['hash_duplicates']]

def short(p):
    parts = p.split(os.sep)
    return os.sep.join(parts[-2:]) if len(parts) >= 2 else p

# Category assignment based on root node names and evidence folder labels
def cat(e):
    rn = ' '.join(e['root_names']).lower()
    rel = e['rel']
    total = e['n_nodes'] + e['n_meshes']
    if 'chef' in rel or 'chef' in rn:
        return ('셰프 캐릭터', ('상' if e['n_nodes']>=50 else '중'))
    if 'roundtrip' in rel or 'roundtrip' in rn:
        return ('맵 장착용 픽스쳐', '하')
    if 'story23' in rel or 'shuttle-basket' in rel:
        return ('셔틀바스켓/바구니', '상')
    if 'story26' in rel or 'mine' in rel:
        return ('광산 바닥', '중')
    if 'story33' in rel or 'floor-swatch' in rel or 'floor' in rn:
        return ('바닥재', '하')
    if 'story41' in rel or 'traffic' in rel:
        return ('교통 신호등', '중')
    if 'story43' in rel or 'conveyor' in rel or 'belt' in rn:
        return ('컨베이어/벨트 타일', '중')
    if 'story44' in rel or 'rope-bridge' in rel:
        return ('밧줄 다리', '상')
    if 'story45' in rel or 'neon' in rel or 'sushi' in rel:
        return ('네온 사시/간판', '중')
    if 'w12_salad' in rel:
        return ('샐러드 소품', '하')
    if 'story12' in rel or 'waterside' in rel:
        return ('워터스ide 랜턴', '하')
    if 'oc2' in rel or 'chopping' in rel or 'counter' in rn or 'crate' in rn:
        return ('T08 소품', '하')
    if 'evidence' in rel:
        return ('셰프 스케일 측정용', '중')
    if 'chef-scale' in rel:
        return ('셰프 스케일 측정용', '중')
    if 'vault' in rel or 'artifacts' in rel:
        return ('조사 산출물', '하')
    if 'static' in rel or 'preview' in rel or 'blender' in rel:
        return ('정적모델/미리보기', '중')
    if 'rough' in rel or 'develop' in rel or '초벌' in rel:
        return ('초벌/러프', '하')
    if 'kitchen' in rel:
        return ('주방 환경', '중')
    if 'props' in rel or 'equipment' in rel or 'ingredients' in rel:
        return ('기구/재료 소모품', '중')
    if 'appliances' in rel or 'dlc-ingredients' in rel or 'vessels' in rel:
        return ('가전/기물', '중')
    return ('기타 미분류', '중')

for e in cands:
    e['cat'], e['diff'] = cat(e)

from collections import Counter
print("=== CATALOG (unique basenames vs full paths) ===")
seen = {}
for e in cands:
    b = e['rel'].split(os.sep)[-1]
    if b not in seen:
        seen[b] = []
    seen[b].append(e)   # store dict, not string

for b, lst in sorted(seen.items()):
    x = lst[0]
    print(f"- {b}  [{x['cat']}/{x['diff']}]  {x['rel']}")
print()
print("=== CATEGORY COUNTS ===")
cc = Counter(e['cat'] for e in cands)
for k,v in sorted(cc.items()):
    print(f"  {k}: {v}")

with open(os.path.join(ROOT,'scratch','candidates-annotated.json'),'w',encoding='utf-8') as fh:
    json.dump(cands, fh, ensure_ascii=False, indent=1)
print()
print("annotated saved")
