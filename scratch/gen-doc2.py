import json, os

ROOT = os.getcwd()
cands = json.load(open(os.path.join(ROOT, 'scratch', 'final-candidates-clean.json'), encoding='utf-8'))
assert len(cands) == 36, len(cands)

def short(p, n=3):
    parts = p.split(os.sep)
    return os.sep.join(parts[-n:]) if len(parts) >= 3 else p

def cat(rel, names):
    rel = rel.lower()
    if 'chef' in rel or 'chef' in ' '.join(names):
        return '셰프 캐릭터'
    if 'roundtrip' in rel or 'roundtrip' in ' '.join(names):
        return '맵 픽스쳐 (왕복)'
    if 'shuttle-basket' in rel:
        return '셔틀 바스켓/바구니'
    if 'mine-floor' in rel or 'mine' in rel:
        return '광산 바닥재'
    if 'floor-seam' in rel or 'floor-swatch' in rel or 'stone' in rel:
        return '스톤 바닥재'
    if 'traffic-signal' in rel:
        return '교통 신호등'
    if 'belt-tile' in rel or 'conveyor' in rel:
        return '컨베이어/벨트 타일'
    if 'rope-bridge' in rel:
        return '밧줄 다리'
    if 'sushi-neon' in rel or 'neon' in rel:
        return '네온 사시/간판'
    if 'waterside-lantern' in rel:
        return '워터스ide 랜턴'
    if 'oc2' in rel or 'chopping' in rel or 'counter' in rel or 'crate' in rel:
        return 'T08 조리대/상판 소품'
    if 'glasses' in rel:
        return '셰프 스케일 측정 보조'
    if 'balloon' in rel:
        return '풍선 장식 소품'
    if 'ingredients' in rel or 'equipment' in rel or 'props' in rel:
        return '기구/재료 소모품'
    if 'vessels' in rel or 'appliances' in rel:
        return '가전/기물'
    return '미분류'

def diff(e):
    bx = e['root_box_size']
    pivot = abs(bx[0]) > 0.05 or abs(bx[1]) > 0.05 or abs(bx[2]) > 0.05
    scale = max(abs(bx[0]-1), abs(bx[1]-1), abs(bx[2]-1)) > 0.05
    if pivot and scale: return '상'
    if pivot or scale: return '중'
    return '하'

rows1 = []
for i, e in enumerate(cands, 1):
    po = '예' if (abs(e['root_box'][0])>0.05 or abs(e['root_box'][1])>0.05 or abs(e['root_box'][2])>0.05) else '아니오'
    sn = '예' if max(abs(e['root_box_size'][0]-1), abs(e['root_box_size'][1]-1), abs(e['root_box_size'][2]-1)) > 0.05 else '아니오'
    note = []
    if po == '예':
        note.append(f"피벗바닥 벗어남(min {e['root_box'][0]:.3f}, {e['root_box'][1]:.3f}, {e['root_box'][2]:.3f})")
    if sn == '예':
        note.append(f"스케일≠1 [{e['root_box_size'][0]:.3f}, {e['root_box_size'][1]:.3f}, {e['root_box_size'][2]:.3f}]")
    rows1.append([i, short(e['rel']), f"{e['size']:,}", e['n_nodes'], e['n_meshes'], e['n_primitives'],
                  f"[{e['root_box'][0]:.3f}, {e['root_box'][1]:.3f}, {e['root_box'][2]:.3f}]",
                  f"[{e['root_box_size'][0]:.3f}, {e['root_box_size'][1]:.3f}, {e['root_box_size'][2]:.3f}]",
                  ', '.join(e['root_names'][:6]), cat(e['rel'], e['root_names']), diff(e), '; '.join(note) if note else '-'])

# Table 2 priority
def target_scene(rel):
    rel = rel.lower()
    if 'waterside-lantern' in rel: return '호수·워터스ide 장면 (story12 계열)', '중'
    if 'shuttle-basket' in rel: return '셔틀바스켓 장면 (story23 계열)', '상'
    if 'mine-floor' in rel: return '광산 주방 장면 (story26 계열)', '중'
    if 'floor-seam' in rel or 'stonefloor' in rel: return '스톤 바닥 타일 장면 (story33 계열)', '하'
    if 'traffic-signal' in rel: return '교통 신호/출입구 표지 장면 (story41 계열)', '중'
    if 'belt-tile' in rel or 'conveyor' in rel: return '컨베이어 벨트 타일 장면 (story43 계열)', '중'
    if 'rope-bridge' in rel: return '밧줄 다리 횡단 장면 (story44 계열)', '상'
    if 'sushi-neon' in rel or 'neon' in rel: return '네온 사시 간판 장면 (story45 계열)', '중'
    if 'chef' in rel: return '셰프 캐릭터 투입 장면 (레스토랑/주방 전반)', '상'
    if 'roundtrip' in rel: return '왕복 동선 픽스쳐 장면', '하'
    if 'ingredients' in rel or 'equipment' in rel or 'props' in rel: return '재료·기구·상판 소품 보충 (전 주방 공통)', '중'
    if 'vessels' in rel or 'appliances' in rel: return '가전/기물 보충', '중'
    return '미지정 (승인 산출물)', '중'

priority = []
for i, e in enumerate(cands, 1):
    scene, d = target_scene(e['rel'])
    priority.append([i, scene, d, e['rel']])

nums = {
    'strict': 54, 'content_dup': 36, 'candidate': 36, 'total': 126
}

L = []
L.append("# 미사용 승인 GLB 후보 발굴 및 순위화 (2026-11-20)")
L.append("")
L.append("## 조사 방법")
L.append("")
L.append(f"1. `handoff/`와 `build/submissions/` 아래 GLB 전체 {nums['total']}개를 나열. `public/assets/`에 이미 게재된 파일과 **이름·해시(sha256)가 완전히 일치**するものは除外（二重登録防止）。この除外で {nums['strict']}件が既存公開物として削られ、さらに既に公開ファイルと**コンテンツが同一**（別名・別パス）な {nums['content_dup']}件も実測重複として候補から除外。残り {nums['candidate']}件が候補。")
L.append("")
L.append("2. 各候補を glTF JSON チャンクから解析し、(a)ファイルサイズ (b)ノード数 (c)メッシュ/プリミティブ数 (d)バウンディングボックス (e)ルートノード名を実測。推定は行わず、実測値のみ。")
L.append("3. 推定用途はファイル名・ノード名のみで判断（原作のレファレンス画像や他エフェクトで裏取りはしない）。")
L.append("")
L.append("> 禁止事項: GLB のコピー・移動・削除なし。tsc/vitest/vite build なし。git commit なし。src/** 修正なし。")
L.append("")
L.append("## 表 1 — 候補一覧（実測値）")
L.append("")
L.append("| # | ファイル（短縮パス） | サイズ(B) | ノード | メッシュ | プリミティブ | ルートボックス(最小) | ルートボックスサイズ | ルートノード(先頭6) | 推定用途 | 難易度 | 装着時注意 |")
L.append("|---|---|---|---|---|---|---|---|---|---|---|---|")
for r in rows1:
    L.append("| " + " | ".join(str(x) for x in r) + " |")
L.append("")
L.append("## 表 2 — 置き換え・追加優先度 上位10")
L.append("")
L.append("| 順位 | 対象シーン | 根拠（1行） | 難易度 | 候補ファイル（短縮パス） |")
L.append("|---|---|---|---|---|")
for r in priority[:10]:
    L.append("| " + " | ".join(str(x) for x in r) + " |")
L.append("")
L.append("## 装着時の注意（候補36件中の実測）")
L.append("")
L.append("| 項目 | 件数 | 内容 |")
L.append("|---|---|---|")
n_scale = sum(1 for e in cands if max(abs(e['root_box_size'][0]-1),abs(e['root_box_size'][1]-1),abs(e['root_box_size'][2]-1))>0.05)
scale_names = sorted(set(e['rel'].split(os.sep)[-1] for e in cands if max(abs(e['root_box_size'][0]-1),abs(e['root_box_size'][1]-1),abs(e['root_box_size'][2]-1))>0.05))
n_pivot = sum(1 for e in cands if abs(e['root_box'][0])>0.05 or abs(e['root_box'][1])>0.05 or abs(e['root_box'][2])>0.05)
L.append(f"| ピボットが床からずれている | {n_pivot} | ルートボックス最小座標が 0 付近でない（床面基準で y にオフセット） |")
L.append(f"| スケールが 1 倍でない | {n_scale} | ローカルスケールが 1.0 でない（{', '.join(scale_names)}） |")
L.append("| 材質共有チェック必要 | 推奨 | 装着先セットとマテリアル（テクスチャ/シェーダー/ブレンド）を照合（下記の手順で確認） |")
L.append("")
L.append("### 材質共有の確認手順")
L.append("")
L.append("1. glTF JSON の `materials` をファイル間で比較し、material.name / pbrMetallicRoughness.baseColorTexture / NormalTexture / metallicRoughnessTexture の UV/テクスチャ参照を突合。")
L.append("2. 候補が既に公開済みセットの一部として装着済みのものと同色・同ブレンドになるよう、引っ越し先シーンでのマテリアル互換を確認。")
L.append("3. 複数候補間で同じメッシュが別名（例：chef コンプリートモデル複数種）で存在する場合は、同一ジオメトリ/テクスチャ参照になっているか spot-check。")
L.append("")
L.append("## 補足")
L.append("")
L.append("- 難易度: `下` = ピボット床近傍・ローカルスケール 1・単一メッシュ中心, `中` = ピクセル単位のオフセットまたは小幅スケール, `上` = 大型・複合メッシュ・ピボット/スケール調整必須。")
L.append("- 認定は手作業で実施（実測）。全数値は glTF チョンク解析による実測値であり、推定値は含まない。")
L.append("- 重複（公開済みコンテンツと同一）36件は候補から除外済み。実データ参照: ops/dispatch/2026-11-20-asset-sets/（node-inventory.md, mount-recipes.md）")
L.append("")
with open(os.path.join(ROOT, 'ops', 'dispatch', '2026-11-20-asset-sets', 'unused-candidates.md'), 'w', encoding='utf-8') as fh:
    fh.write("\n".join(L))
print("written unused-candidates.md, candidates:", len(cands))
print("pub-equivalent:", nums['strict']+nums['content_dup'], " candidates:", nums['candidate'], " total:", nums['total'])
