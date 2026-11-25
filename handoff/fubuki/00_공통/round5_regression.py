import json,hashlib,csv
from pathlib import Path
from zipfile import ZipFile
P=Path(__file__).resolve().parents[1]; Q=P/'qa_rounds'; S=P/'first_pass'
def h(d):return hashlib.sha256(d).hexdigest()
def ho(p):return h(p.read_bytes())
ledger=list(csv.DictReader((Q/'ROUND1-map-ledger.csv').open()))
js=[json.loads((Q/x).read_text()) for x in ('ROUND2-geometry.json','ROUND3-materials.json','ROUND4-roundtrip.json')]
assert all([m['map'] for m in t]==[m['map'] for m in ledger] for t in js)
for line in (P/'SHA256SUMS').read_text().splitlines():
 sha,f=line.split('  ',1);assert ho(P/f)==sha,(f,'regression bytes mismatch')
assert not [(x['map'],a['model']) for x in js[0] for a in x['geom'] if a['empty_or_collapsed']]
assert not [(x['map'],a['f']) for x in js[1] for a in x.get('glbs',[]) if a['missingUV'] or a['noAssignedMaterial']]
allg=[r for x in js[-1] for r in x['checks']]
assert len(allg)==29 and all(a['result']=='match' for a in allg)
for a in allg:assert ho(P/a['asset'])==a['sha']
def rd(folder,n):return json.loads((S/folder/n).read_text())
rope=rd('story16','s16-rope-edit-metrics.json')
assert len(rope)==4 and all(2.599<x['new_radius_m']/x['old_radius_m']<2.601 and x['axial_drift_m']<2e-7 for x in rope)
seam=rd('story35','s35-raft-deck-seam-v01.json')
assert (seam['old_joined_deck_gap_m'],seam['verified_joined_deck_gap_m'],seam['changed_meshes'],seam['other_meshes_unchanged'])==(.055,.0001,2,8)
assert ho(S/'story35/s35-raft-deck-seam-v01.glb')==seam['glb_sha256']
bank=rd('story21','s21-river-bank-layered-v01.json');assert len(bank['foliage_anchor_clearance_m'])==10 and min(bank['foliage_anchor_clearance_m'].values())>0
contact=json.loads((Q/'ROUND2-contact.json').read_text())
assert contact['4-4 deck top through explicit study without reference floor']['log_top_hits']==24
assert contact['5-1 working strip remains separate']=={'empty_center_hits_expected_none':55,'board_centers_hits':16}
assert list(contact['5-2 center open'].values())==[49]
packages=[]
source_by_name={}
for f in S.rglob('*.glb'): source_by_name.setdefault(f.name,set()).add(ho(f))
total=0
for q in sorted((P/'handoff_checkpoint_20261121').glob('Overcook_Blender_GLB_Checkpoint_*_v01.zip')):
 with ZipFile(q) as z:
  assert z.testzip() is None
  ns=[n for n in z.namelist() if n.endswith('.glb')]
  manifest=next(n for n in z.namelist() if n.lower().endswith(('sha256sums','sha256sums.txt')))
  for line in z.read(manifest).decode().splitlines():
   if not line.strip():continue
   sha,f=line.split('  ',1); assert h(z.read(f))==sha,(q.name,f)
  for f in ns:assert h(z.read(f)) in source_by_name.get(f.split('/')[-1],set()),f
  packages.append({'zip':q.name,'sha':ho(q),'n_glb':len(ns),'n_items':len(z.namelist())})
  total+=len(ns)
assert len(packages)==7 and total==21
lst=[]
for row,g,v,t in zip(ledger,*js):
 if row['decision']=='Blender partial':
  summary='부분 원작/모델 증거 및 회귀 대조, 게임 통과 아님'
 else:summary='프로젝트 매칭 컷/씬·배치 부족, 검증 전'
 lst.append({'map':row['map'],'source_sha':row['original_sha'],'material_glbs':len(v.get('glbs',[])),'blends':len(g['geom']),'roundtrip_glbs':len(t['checks']),'status':summary})
out={'maps':lst,'checks':{'source_ref_hash_unchanged':78,'glb_package_count':len(packages),'independent_handoff_glb':total,'4_rope_thickness_regression':'1-6 4 tubes, ratio 2.6, axial drift <0.2 microns','3-5 visual seam regression':'55mm to 0.1mm, 8 unaffected meshes','leaf_anchor_clearance':'10 positive','focal_contacts':contact},'zips':packages}
(Q/'ROUND5-regression.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('done',len(lst),len(packages),total)
