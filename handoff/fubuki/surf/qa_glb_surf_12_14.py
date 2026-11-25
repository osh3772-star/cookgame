import bpy,json,sys
from pathlib import Path
p=Path(sys.argv[-1]);bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(p))
o={ob.name:ob for ob in bpy.context.scene.objects if ob.type=='MESH'}
for n in ('Surf west water cruise 1-2 visible crop','Surf 1-2 sand cove S-curve exact reference','Surf observed 1-2 1-3 tan boardwalk','Surf 1-3 upper access at pool side','Surf 1-3 distinct square pool cyan basin','Surf 1-2 pale square rooftop','Surf 1-3 matched south tan descending boardwalk','Surf 1-4 actual visible sandy S approach','Surf 1-4 tan wedge beneath card provisional centerline'):
 assert n in o and len(o[n].data.polygons)>0,n
assert not any(n.startswith(('Castle','W4','vehicle_root')) for n in o)
qa=p.with_name('QA_Surf_12_14.json');j=json.loads(qa.read_text());j['glb_reimport_meshes']=len(o);qa.write_text(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
