import json

salad = json.load(open('ops/dispatch/2026-11-20-asset-sets/salad-summary.json'))
maptools = json.load(open('ops/dispatch/2026-11-20-asset-sets/map-summary.json'))

def fmt(v):
    return f"{v:.4g}"

def fmt_box(b):
    return "[" + ", ".join(f"{v:.3f}" for v in b) + "]"

def fmt_size(s):
    return "[" + ", ".join(f"{v:.3f}" for v in s) + "]"

def tree_lines(t):
    out = []
    for depth, line in t:
        out.append("  " * depth + line)
    return "\n".join(out) if out else "(no nodes)"

def fmt_nodes(nodes):
    return ", ".join(f"{n['name']} ({n['size'][0]:.3f}x{n['size'][1]:.3f}x{n['size'][2]:.3f} m)" for n in nodes)

# ---------- Node inventory ----------
L = []
L.append("# 에셋 세트 노드 인벤토리 (2026-11-20)")
L.append("")
L.append("glTF JSON 청크를 실제 파싱해 수집한 값이다. 단위는 미터(m). 괄호는 3단계까지 표기한 트리.")
L.append("")
L.append("## w12-salad-equipment-v0.1 (Set A)")
L.append("")
L.append("| 파일 | (a) 크기(bytes) | (b) 루트 노드 | (d) 노드 수 | (e) 메시/프리미티브 수 | (e) 루트 바운딩 박스(size) |")
L.append("|---|---|---|---|---|---|")
for e in salad:
    L.append(f"| {e['file']} | {e['bytes']:,} | " + ", ".join(e['root_names']) + f" | {e['n_nodes']} | {e['n_meshes']} / {e['n_primitives']} | {fmt_box(e['root_box'])} |")
L.append("")
L.append("### 노드 트리 (상위 3단계, Set A)")
L.append("")
for e in salad:
    L.append("#### " + e['file'])
    L.append("")
    L.append("```")
    L.append(tree_lines(e['tree']))
    L.append("```")
    L.append("")
L.append("### 메시 노드 바운딩 박스 (미터)")
L.append("")
L.append("| 파일 | 노드 | 바운딩 박스(size) |")
L.append("|---|---|---|")
for e in salad:
    for n in e['mesh_nodes']:
        L.append(f"| {e['file']} | {n['name']} | {fmt_size(n['size'])} |")
L.append("")
L.append("## map-tools-v0.1 (Set B)")
L.append("")
L.append("| 파일 | (a) 크기(bytes) | (b) 루트 노드 | (d) 노드 수 | (e) 메시/프리미티브 수 | (e) 루트 바운딩 박스(size) |")
L.append("|---|---|---|---|---|---|")
for e in maptools:
    L.append(f"| {e['file']} | {e['bytes']:,} | " + ", ".join(e['root_names']) + f" | {e['n_nodes']} | {e['n_meshes']} / {e['n_primitives']} | {fmt_box(e['root_box'])} |")
L.append("")
L.append("### 노드 트리 (상위 3단계, Set B)")
L.append("")
for e in maptools:
    L.append("#### " + e['file'])
    L.append("")
    L.append("```")
    L.append(tree_lines(e['tree']))
    L.append("```")
    L.append("")
L.append("### 메시 노드 바운딩 박스 (미터)")
L.append("")
L.append("| 파일 | 노드 | 바운딩 박스(size) |")
L.append("|---|---|---|")
for e in maptools:
    for n in e['mesh_nodes']:
        L.append(f"| {e['file']} | {n['name']} | {fmt_size(n['size'])} |")
L.append("")
L.append("## 요약")
L.append("")
L.append(f"| 세트 | GLB 수 | 총 노드 수 | 총 메시 수 | 총 프리미티브 수 |")
L.append(f"|---|---|---|---|---|")
L.append(f"| w12-salad-equipment-v0.1 | {len(salad)} | {sum(e['n_nodes'] for e in salad)} | {sum(e['n_meshes'] for e in salad)} | {sum(e['n_primitives'] for e in salad)} |")
L.append(f"| map-tools-v0.1 | {len(maptools)} | {sum(e['n_nodes'] for e in maptools)} | {sum(e['n_meshes'] for e in maptools)} | {sum(e['n_primitives'] for e in maptools)} |")
L.append("")
with open('ops/dispatch/2026-11-20-asset-sets/node-inventory.md', 'w', encoding='utf-8') as fh:
    fh.write("\n".join(L))
print("node-inventory.md written:", sum(1 for _ in open('ops/dispatch/2026-11-20-asset-sets/node-inventory.md')), "lines")
