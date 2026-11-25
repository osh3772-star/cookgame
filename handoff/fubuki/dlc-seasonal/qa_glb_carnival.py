import bpy,sys,json
from pathlib import Path
p=Path(sys.argv[-1]);bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(p));objs={o.name:o for o in bpy.context.scene.objects if o.type=='MESH'}
for n in ('Carnival continuous Home 1-1 1-2 dirt route','Carnival continuous lower green floor','Carnival turquoise conical cloth 1','Carnival turquoise conical cloth 2','Carnival orange Home diamond sign'):
 assert n in objs and len(objs[n].data.polygons)>0,n
assert not any(n.startswith(('Castle','W4','vehicle_root')) for n in objs)
qa=p.with_name('QA_Carnival.json');d=json.loads(qa.read_text());d['geometry_glb_reimport_meshes']=len(objs)
qa.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
