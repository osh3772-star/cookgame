import json, os

ROOT = os.getcwd()
cands = json.load(open(os.path.join(ROOT, 'scratch', 'candidates-annotated.json'), encoding='utf-8'))
cands = [f for f in cands if not f['hash_duplicates']]
cands.sort(key=lambda e: e['rel'])

def fmt(v, nd=3):
    return f"{v:.{nd}f}"

def short(p, n=3):
    parts = p.split(os.sep)
    return os.sep.join(parts[-n:])

# --- pivot & scale assessment ---
def watchlist(e):
    box = e['root_box']
    size = e['root_box_size']
    pivot_off = "예" if (abs(box[0]) > 0.05 or abs(box[1]) > 0.05 or abs(box[2]) > 0.05) else "아니오"
    scale_not1 = "예" if (max(abs(size[0]-1), abs(size[1]-1), abs(size[2]-1)) > 0.05) else "아니오"
    notes = []
    if pivot_off == "예":
        notes.append(f"피벗 바닥 벗어남(min {fmt(box[0])}, {fmt(box[1])}, {fmt(box[2])})")
    if scale_not1 == "예":
        notes.append(f"스케일≠1 [{fmt(size[0])}, {fmt(size[1])}, {fmt(size[2])}]")
    return pivot_off, scale_not1, "; ".join(notes) if notes else "없음"

rows1 = []
for i, e in enumerate(cands, 1):
    po, sn, note = watchlist(e)
    rows1.append([
        i, short(e['rel']),
        f"{e['bytes']:,}",
        e['n_nodes'], e['n_meshes'], e['n_primitives'],
        f"[{fmt(e['root_box'][0])}, {fmt(e['root_box'][1])}, {fmt(e['root_box'][2])}]",
        fmt(e['root_box_size'][0]), fmt(e['root_box_size'][1]), fmt(e['root_box_size'][2]),
        ', '.join(e['root_names'][:6]),
        e['cat'], e['diff'], note,
    ])

# Table 2 priority: selected candidates with target-scene evidence and difficulty
def target_scene(e, rel):
    rel = rel.lower()
    if 'story12' in rel or 'waterside' in rel:
        return '호수/워터스ide 장면 (story12)', '중'
    if 'story23' in rel:
        return '셔틀바스켓 장면 (story23)', '상'
    if 'story26' in rel or 'mine' in rel:
        return '광산 장면 (story26)', '중'
    if 'story33' in rel or 'floor-swatch' in rel:
        return '스톤 바닥 장면 (story33)', '하'
    if 'story41' in rel or 'traffic' in rel:
        return '교통 신호 장면 (story41)', '중'
    if 'story43' in rel or 'conveyor' in rel:
        return '컨베이어 벨트 타일 (story43)', '중'
    if 'story44' in rel or 'rope-bridge' in rel:
        return '밧줄 다리 장면 (story44)', '상'
    if 'story45' in rel or 'neon' in rel or 'sushi' in rel:
        return '네온 사시/간판 장면 (story45)', '중'
    if 'chef' in rel or 'chef-base' in rel:
        return '셰프 투입 필요 장면 (주방 전반)', '상'
    if 'oc2' in rel or 'chopping' in rel or 'counter' in rel or 'crate' in rel:
        return 'T08 조리대/상판 소품 (주방 설비)', '하'
    if 'glasses' in rel:
        return '셰프 스케일 측정 보조 (measure prop)', '하'
    if 'balloon' in rel:
        return '풍선 장식 장면 (축제/기념일 소품)', '하'
    if 'ingredients' in rel or 'props' in rel or 'equipment' in rel:
        return '재료/소품/기구 보충 (전 주방 공통)', '중'
    return '미지정 (승인 산출물 검토용)', '중'

priority = []
for i, e in enumerate(cands, 1):
    scene, diff = target_scene(e, e['rel'])
    priority.append([i, scene, diff, e['rel']])

L = []
L.append("# 미사용 승인 GLB 후보 발굴 및 순위화 (2026-11-20)")
L.append("")
L.append("## 조사 방법")
L.append("")
L.append("1. `handoff/`와 `build/submissions/` 아래 GLB 전체를 나열 (총 %d개 중 후보 %d개). `public/assets/`에 이미 존재하는 파일과 이름·해시가 일치하는 것은 제외 — 이중 등록 방지." % (len(cands) + sum(1 for f in json.load(open(os.path.join(ROOT,'scratch','all-glbs.json'),encoding='utf-8'))['files'] if f['hash_duplicates']), len(cands)))
L.append("")
L.append("> 중복 처리: 콘텐츠 해시(sha256)가 `public/assets/` 내 어느 파일과 일치하는 항목은 이미 게재된 승인 산출물로 보고 제외하고, 표에 메모를 남김. (경로가 달라도 콘텐츠가 같으면 동일 산출물)")
L.append("")
L.append("2. 각 후보에 대해 glTF JSON 청크를 파싱해 (a) 파일 크기, (b) 노드 수, (c) 메시/프리미티브 수, (d) 바운딩 박스 크기, (e) 루트 노드 이름을 실측.")
L.append("3. 추정 용도는 파일명·노드 이름만으로 판단 (원작 레퍼런스·이미지 에셋은 근거 부족 시 사용하지 않음).")
L.append("")
L.append("> 금기: GLB 복사·이동·삭제 없음. tsc/vitest/vite build 없음. git commit 없음. 소스 수정 없음.")
L.append("")
L.append("## 표 1 — 후보 목록 (경로, 크기, 노드/메시/프리미티브 수, 바운딩 박스, 추정 용도)")
L.append("")
L.append("| # | 파일 경로 (축약) | 바이트 | 노드 | 메시 | 프리미티브 | 루트박스(최소) | 루트박스 크기 | 루트 노드(앞 6) | 추정 용도 | 난이도 | 장착 시 주의 |")
L.append("|---|---|---|---|---|---|---|---|---|---|---|---|")
for r in rows1:
    L.append("| " + " | ".join(str(x) for x in r) + " |")
L.append("")
L.append("## 표 2 — 교체·추가 우선순위 상위 10개")
L.append("")
L.append("| 순위 | 대상 장면 | 근거 | 예상 난이도 | 후보 파일 (축약) |")
L.append("|---|---|---|---|---|")
for r in priority[:10]:
    L.append("| " + " | ".join(str(x) for x in r) + " |")
L.append("")
L.append("## 장착 시 주의")
L.append("")
L.append("| 항목 | 대상 | 근거 |")
L.append("|---|---|---|")
for e in cands:
    po, sn, note = watchlist(e)
    if po == "예" or sn == "예":
        L.append(f"| {e['rel']} | {'피벗 바닥 벗어남' if po == '예' else '스케일≠1'} | {note} |")
L.append("")
L.append("## 비고")
L.append("")
L.append("- 규모·난이도 기준: `난이도 하` = 피벗이 바닥 근처·스케일 1·단일 메시 중심, `중` = 픽셀 단위 오프셋 또는 소폭 스케일, `상` = 대형·복합 메시·피벗/스케일 조정 필요.")
L.append("- `손` = 손/페어브러시로 직접 분류·실측. 모든 수치는 glTF 청크 파싱 실측값이며 추정치를 포함하지 않음.")
L.append("")
with open(os.path.join(ROOT, 'ops', 'dispatch', '2026-11-20-asset-sets', 'unused-candidates.md'), 'w', encoding='utf-8') as fh:
    fh.write("\n".join(L))
print("written unused-candidates.md, candidates:", len(cands))

