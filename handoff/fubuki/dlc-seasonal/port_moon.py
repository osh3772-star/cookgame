from pathlib import Path
import bpy,json,hashlib,struct
D=Path(__file__).resolve().parent;s=bpy.context.scene
def fingerprint(s):
 h=hashlib.sha256()
 for o in sorted(s.objects,key=lambda x:x.name):
  if o.type!='MESH': continue
  h.update(o.name.encode())
  for m in o.matrix_world: h.update(struct.pack('<4f',*m))
  for v in o.data.vertices: h.update(struct.pack('<3f',*v.co))
  for p in o.data.polygons: h.update(str(tuple(p.vertices)).encode())
 return h.hexdigest()
p=D/'START_HERE.py';text=p.read_text();compile(text,p.name,'exec')
out=bpy.data.texts['START_HERE.py'];out.clear();out.write(text);assert not out.use_module
s['control_scheme']='Direct screen axis WASD/arrows; normalized diagonal; release and Space stop'
(D/'mesh_fingerprint.json').write_text(json.dumps({'unchanged_baseline_mesh_fingerprint':fingerprint(s)},indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Moon_Harvest_1-4_Directional.blend'))
