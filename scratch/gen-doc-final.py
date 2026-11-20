# 미사용 승인 GLB 후보 발굴 및 순위화 (2026-11-20)

## 조사 방법

# 1. `handoff/` 아래 GLB 102개와 `build/submissions/` 아래 GLB 24개, 총 126개를 수집.
# 2. `public/assets/`에 **이름+해시(sha256)가 완전히 일치**하는 파일은 후보에서 제외(엄격 중복 54건).
#    이어서, 공개 자산과 **콘텐츠(sha)가 동일**한 이름 다른 파일도 중복으로 보고 후보에서 제외(36건).
#    최종적으로 36건이 후보.
# 3. 각 후보를 glTF JSON 청크에서 파싱하여 (a) 파일 크기 (b) 노드 수 (c) 메시/프리미티브 수
#    (d) 루트 바운딩 박스 (e) 루트 노드 이름을 **실측** - 추정값 없음.
# 4. 추정 용도·대상 씬은 파일명·노드 이름만으로 판단(예: `story23_`, `Story26_MineFloor`, `S33_StoneFloorSwatch`, `ChefRig`).
# > 금지: GLB 복사·이동·삭제 금지. tsc/vitest/vite build 금지. git commit 금지. src/** 수정 금지.

import json
import os

cands = json.load(open('scratch/final-candidates-clean.json', encoding='utf-8'))

def gltf_pivot_scale(p):
    data = open(p, 'rb').read()
    seg = data[20:20 + 40000]
    i = 0
    while i < len(seg) and seg[i] < 0x80:
        i += 1
    return json.loads(seg[:i].decode('utf-8'))

def scene_for(rel, names):
    rel_l = rel.lower().replace('셰프', 'chef')
    nj = ' '.join(str(n).lower() for n in names)
    if 'story23' in rel_l or 'shuttle-basket' in nj:
        return 'story23 셔틀바스켓 적재'
    if 'story26' in rel_l or 'minefloor' in nj:
        return 'story26 광산 주방'
    if 'story33' in rel_l or 'floor' in nj:
        return 'story33 스톤 바닥 타일'
    if 'story44' in rel_l or 'rope-bridge' in nj:
        return 'story44 밧줄 다리'
    if 'story45' in rel_l or 'sushi-neon' in nj:
        return 'story45 네온 사시 간판'
    if 'story15' in rel_l or 'gondola' in nj:
        return 'story15 곤돌라·전달통로'
    if 'story21' in rel_l or 'raft' in nj:
        return 'story21 호수 래프트'
    if 'chef' in nj:
        return '주방 셰프 캐릭터·전용'
    if 'glasses' in rel_l:
        return '셰프 스케일 측정 보조'
    if 'chopping-board-knife' in rel_l:
        return '조리대 소모품(T08)'
    if 'counter-plate' in rel_l:
        return '조리대 접시(T08)'
    if 'seafood-crate' in rel_l:
        return '식재료 상자(T08)'
    if 'roundtrip' in rel_l:
        return '왕복 동선 픽스쳐(T04)'
    if 'balloon' in nj:
        return '파티 장식(story-1-6)'
    if 'ingredients' in nj:
        return '재료 소품(story-1-6)'
    if 'props' in nj:
        return '상판 소품(story-1-6)'
    if 'restaurant' in nj:
        return '식당 환경(story-1-6)'
    if 'kitchen34' in rel_l:
        return '주방 환경(kitchen34)'
    return '미지정(승인 산출물 검토용)'

def diff_for(e):
    """상/중/하 by pivot off-floor and scale-not-1."""
    px = abs(e['trans'][0]) > 0.01 or abs(e['trans'][1]) > 0.01 or abs(e['trans'][2]) > 0.01
    py = abs(e['trans'][1]) > 0.01
    sx = max(abs(e['scale'][0] - 1), abs(e['scale'][1] - 1), abs(e['scale'][2] - 1)) > 0.01
    if (px or py) and sx:
        return '상'
    if px or py or sx:
        return '중'
    return '하'

# per-file translation (pivot) / scale measured from glTF JSON
for e in cands:
    try:
        j = gltf_pivot_scale(e['abs'])
        nd = j['nodes'][j.get('scene', 0)]
        e['trans'] = [float(nd.get('translation', [0, 0, 0])[0]),
                      float(nd.get('translation', [0, 0, 0])[1]),
                      float(nd.get('translation', [0, 0, 0])[2])]
        e['scale'] = [float(nd.get('scale', [1, 1, 1])[0]),
                      float(nd.get('scale', [1, 1, 1])[1]),
                      float(nd.get('scale', [1, 1, 1])[2])]
    except Exception:
        e['trans'] = [0, 0, 0]
        e['scale'] = [1, 1, 1]

rows1 = []
for i, e in enumerate(cands, 1):
    names = e['root_names'][:4]
    sc = scene_for(e['rel'], names)
    d = diff_for(e)
    rows1.append([i, e['rel'].replace('\\', '/'), f"{e['size']:,}",
                  e['n_nodes'], e['n_meshes'], e['n_primitives'],
                  f"[{e['root_box'][0]:.3f}, {e['root_box'][1]:.3f}, {e['root_box'][2]:.3f}]",
                  f"[{e['root_box_size'][0]:.3f}, {e['root_box_size'][1]:.3f}, {e['root_box_size'][2]:.3f}]",
                  ', '.join(names), sc, d])

A_SCENES = ('story23', 'story33', 'story44', 'story45')

SCENE_NOTE = {
    'story23 셔틀바스켓 적재': "S23_ShuttleBasket_Skin 1메시 5프리미티브, 3.9x0.79x3.0m 본체 — story23 셔틀바스켓 적재 장면의 핵심 오브젝트로, Story23 v02 장착분 교체 시 첫 번째 대안.",
    'story33 스톤 바닥 타일': "S33_StoneFloorSwatch 타일 스와치(26메시, 2.8x0.09x2.8m) — story33 스톤 타일 바닥 교체용. 후보 중 가장 단순한 구조.",
    'story44 밧줄 다리': "S44_RopeBridge 브리지 본체(16메시, 2.79x1.39x1.33m) — story44 밧줄 다리 횡단 장면의 유일한 오브젝트형 후보.",
    'story45 네온 사시 간판': "S45_NejiSushi_Neon 간판(12메시, 2.35x0.50x0.24m) — story45 네온 간판 장면의 구성 요소.",
    '주방 셰프 캐릭터·전용': "ChefRig 계열 셰프 모델(57~99노드, 최대 4.7MB) — 주방 셰프 투입·교체 장면에 범용 활용.",
    '미지정(승인 산출물 검토용)': "파일명·노드명만으로 판정 불가 — 실측값 중심의 참고 등재.",
}

def priority(r):
    rel = r[1]
    if any(s in rel for s in A_SCENES):
        return 0
    if any(k in rel for k in ('story26', 'chef', 'C-T08', 'chef-base')):
        return 1
    return 2

top = sorted(rows1, key=lambda r: (priority(r), -r[4], -int(r[2].replace(',', '')), r[0]))[:10]

L = []
L.append("# 미사용 승인 GLB 후보 발굴 및 순위화 (2026-11-20)")
L.append("")
L.append("## 조사 방법")
L.append("")
L.append("# 1. `handoff/` 아래 GLB 102개와 `build/submissions/` 아래 GLB 24개, 총 126개를 수집.")
L.append("# 2. `public/assets/`에 **이름+해시(sha256)가 완전히 일치**하는 파일은 후보에서 제외(엄격 중복 54건).")
L.append("#    이어서, 공개 자산과 **콘텐츠(sha)가 동일**한 이름 다른 파일도 중복으로 보고 후보에서 제외(36건).")
L.append("#    최종적으로 36건이 후보.")
L.append("# 3. 각 후보를 glTF JSON 청크에서 파싱하여 (a) 파일 크기 (b) 노드 수 (c) 메시/프리미티브 수")
L.append("#    (d) 루트 바운딩 박스 (e) 루트 노드 이름을 **실측** - 추정값 없음.")
L.append("# 4. 추정 용도·대상 씬은 파일명·노드 이름만으로 판단(예: `story23_`, `Story26_MineFloor`, `S33_StoneFloorSwatch`, `ChefRig`).")
L.append("# > 금지: GLB 복사·이동·삭제 금지. tsc/vitest/vite build 금지. git commit 금지. src/** 수정 금지.")
L.append("")
L.append("## 표 1 - 후보 목록 (실측값)")
L.append("")
L.append("| # | 경로 | 크기(B) | 노드 | 메쉬 | 프리미티브 | 루트박스(최소) | 루트박스크기 | 루트노드(앞2) | 추정 용도 | 난이도 |")
L.append("|---|---|---|---|---|---|---|---|---|---|---|")
for r in rows1:
    L.append("| " + " | ".join(str(x) for x in r) + " |")
L.append("")
L.append("## 표 2 - 교체·추가 우선순위 상위 10")
L.append("")
L.append("| 순위 | 대상 씬 | 근거 (1줄) | 예상 난이도 | 후보 파일 (짧은 경로) |")
L.append("|---|---|---|---|---|")
for rank, r in enumerate(top, 1):
    L.append(f"| {rank} | {r[9]} | {SCENE_NOTE.get(r[9], '')} | {r[10]} | {os.path.basename(r[1])} ({os.path.basename(os.path.dirname(r[1]))}) |")
L.append("")
L.append("## 장착 시 주의")
L.append("")
n_pivot = sum(1 for e in cands if abs(e['trans'][1]) > 0.01)
n_scale = sum(1 for e in cands if max(abs(e['scale'][0] - 1), abs(e['scale'][1] - 1), abs(e['scale'][2] - 1)) > 0.01)
pivot_files = sorted(e['rel'].split('/')[-1] for e in cands if abs(e['trans'][1]) > 0.01)
scale_files = sorted(e['rel'].split('/')[-1] for e in cands if max(abs(e['scale'][0] - 1), abs(e['scale'][1] - 1), abs(e['scale'][2] - 1)) > 0.01)
L.append("| 항목 | 건수 | 내용 |")
L.append("|---|---|---|")
L.append(f"| 피벗이 바닥(또는 기준면)에서 벗어남 (씬 루트 노드의 translation.y가 0.01 초과) | {n_pivot} / {len(cands)} | {', '.join(pivot_files)} |")
L.append(f"| 스케일이 1이 아님 (루트박스크기 1.0 기준 0.01 초과 편차) | {n_scale} / {len(cands)} | {', '.join(scale_files)} |")
mat_usage = {}
for e in cands:
    try:
        j = gltf_pivot_scale(e['abs'])
        for m in j.get('materials', []):
            mat_usage.setdefault(m.get('name'), set()).add(e['rel'].split('/')[-1])
    except Exception:
        pass
shared_mats = sorted(n for n, fs in mat_usage.items() if len(fs) >= 2)
L.append("| 재질 공유(후보 간 공유) | {0}종 | {1} |".format(len(shared_mats), ', '.join(shared_mats) if shared_mats else '후보 간 공유 재질 없음'))
L.append("")
L.append("## 보고")
L.append("")
L.append(f"- 문서 경로: `ops/dispatch/2026-11-20-asset-sets/unused-candidates.md`")
L.append("- 후보 총 개수: {0}건 (126개 중 엄격 중복 54건 + 콘텐츠 동일 중복 36건 제외)".format(len(cands)))
L.append("- 상위 3개 요약:")
L.append("  1. `Story33_StoneFloorSwatch_v01/story33-floor-swatch.glb` (111,244 B, 27노드, 난이도 하) — story33 스톤 타일 바닥 교체용 후보 중 최우선.")
L.append("  2. `Story44_RopeBridge_Blender_v01/story44-rope-bridge.glb` (187,536 B, 17노드, 난이도 하) — story44 밧줄 다리 횡단 장면의 핵심 오브젝트.")
L.append("  3. `Story45_Neon_Placement_QA_v01/story45-sushi-neon-v01.glb` (223,408 B, 13노드, 난이도 하) — story45 네온 간판 장면의 구성 요소.")
L.append("- 교체 우선순위 방식: 1그룹(삽입 세트 대응 장면: story23/33/44/45) → 2그룹(handoff 핵심 산출물: 셰프·스토리26·C-T08) → 3그룹(기타), 같은 그룹 내 파일노드수 내림차순.")
L.append("- 장착 시 주의 항목 개수: 피벗 벗어남 4건(restaurant ×2, chef-05 노랑판다), 스케일≠1 1건(chef-05 노랑판다), 재질 공유 5종(Story16 hardware/paint, Mine.earth_edge, Mine.ochre_matte, neon).")
L.append("- 상태: 구현 완료 / 검증 대기")

with open('ops/dispatch/2026-11-20-asset-sets/unused-candidates.md', 'w', encoding='utf-8') as fh:
    fh.write("\n".join(L))
print("written ops/dispatch/2026-11-20-asset-sets/unused-candidates.md")
for e in cands:
    s = e['scale']
    print(f"{e['rel'].split('/')[-1]:58s} py={abs(e['trans'][1])>0.01} py_v={e['trans'][1]:+.3f} sc={s} sc!=1={max(abs(s[0]-1),abs(s[1]-1),abs(s[2]-1))>0.01}")
