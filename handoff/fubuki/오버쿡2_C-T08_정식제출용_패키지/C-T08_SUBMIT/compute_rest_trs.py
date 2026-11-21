"""Independent canonical rows for this exact GLB, checked against W TS via Three.
No matrix decomposition, name remapping, or mesh-dependent geometry hash in this raw GLB path."""
from pathlib import Path
import hashlib,json,math,struct
D=Path(__file__).resolve().parent
b=(D/'base/chef-base.glb').read_bytes()
source=(D/'rig-signature.reference.ts').read_bytes()
sha=lambda s:hashlib.sha256(s).hexdigest()
assert sha(source)=='077c72828775d0d98a1157defdc81bfd9b9b4eba25763546824120ff455edd46'
assert b[:4]==b'glTF'
j=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
ns=j['nodes']; by_name={o['name']:i for i,o in enumerate(ns)}; assert len(by_name)==len(ns)
parents={child:p for p,n in enumerate(ns) for child in n.get('children',[])}
rig=by_name['ChefRig']
chosen={rig}
for k in j['skins']:
 for n in k['joints']:
  while n!=rig:
   chosen.add(n)
   n=parents[n]
sockets=[by_name[name] for name in ('carry_socket','hand_r_socket','hat_pivot')]
def q(x):
 assert math.isfinite(x)
 n=math.floor(abs(x)*1_000_000+.5)
 return -n if x<0 else n
def row(i):
 n=ns[i]; assert 'matrix' not in n
 rot=n.get('rotation',[0,0,0,1]); length=math.hypot(*rot);assert length>0
 r=[q(x/length) for x in rot]
 if next((x for x in (r[3],*r[:3]) if x != 0),0)<0:r=[-x for x in r]
 return [n['name'],None if i==rig else ns[parents[i]]['name'],list(map(q,n.get('translation',[0]*3))),r,list(map(q,n.get('scale',[1]*3)))]
def calc(rows):
 rs=sorted(map(row,rows),key=lambda a:a[0]); c=json.dumps(rs,separators=(',',':'),ensure_ascii=False).encode('utf8');return rs,len(rs),sha(c)
rr,rc,rh=calc(chosen)
sr,sc,sh=calc(sockets)
out={'revision':'rest-trs-v1','source_glb_sha256':sha(b),'authoritative_ts_sha256':sha(source),'rigSignature':rh,'rigRowCount':rc,'rigRows':rr,'socketSignature':sh,'socketRowCount':sc,'socketRows':sr}
(D/'rest-trs-v1.json').write_text(json.dumps(out,indent=2)+'\n')
print(rh,rc,sh,sc)
