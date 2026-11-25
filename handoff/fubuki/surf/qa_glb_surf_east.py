import bpy,sys,json
from pathlib import Path
p=Path(sys.argv[-1])
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(p))
objs={o.name:o for o in bpy.context.scene.objects if o.type=='MESH'}
for n in ('Surf west water cruise painted lane','Surf west native red ramp','Surf 2-3 observed hill bend','Surf east native red ramp','Surf east water cruise painted lane','Surf 2-3 upper palm shelf','Surf east water cruise native visible 2-3 to 2-2 approach','Surf 2-2 north shore visible wet-to-dry cut'):
 assert n in objs and len(objs[n].data.polygons)>0,n
assert not any(k.startswith(('Castle','W4','vehicle_root')) for k in objs)
qa=p.with_name('QA_Surf_East_Shore.json');summary=json.loads(qa.read_text());summary['glb_reimport_meshes']=len(objs);qa.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
