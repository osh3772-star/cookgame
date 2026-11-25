import bpy,sys,json
from pathlib import Path
from mathutils import Vector
f=Path(sys.argv[-1])
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(f))
meshes=[e for e in bpy.context.scene.objects if e.type=='MESH']
assert len(meshes)>150,len(meshes)
names=set(e.name for e in meshes)
t={'W1 lower gold booster ramp','W1 upper gold booster ramp','W2 2-2 sky plateau shape','W2 green water to sky ramp','W2 water cruise lane','W2 pond lake non-driveable','W2 second green ramp sky to desert','W2 first wood plank ramp to 2-4','W2 shared wooden ramp between 2-4 and 2-5','W2 wood ramp from 2-5 toward 2-6','W3 blue grade into 3-1','W3 short blue crossing surface form not proven','W3 tan plank grade toward 3-4'}
t.update({"W3 3-5 water cruise lane main","W3 3-5 verified low bank rise","W3 3-6 mustard mine shelf top","W3 3-6 blue ramp to mustard shelf","W3 3-6 visible mustard stop approach"})
t.update({"Castle east gray road toward W3 blue ramp","Castle grey keep","Castle teal keep roof"})
t.update({"W4 purple lane to 4-3 and visible outgoing crop","W4 short tan plank from green bank to marsh","W4 4-2 green near shore track","W4 water cruise lane 4-1 to 4-2","W4 pond lake only tracked lane navigable","W4 4-1 gray mainland approach"})
t.update({"Castle W2 west grass shoreline observed S asphalt","Castle W2 court exit PROVISIONAL short occlusion","Castle green shore western underlying land"})
t.update({"W4 violet 4-3 to 4-4 visible bog bend","W4 4-4 visible tan boardwalk to city","W4 4-5 tarmac city return bend","W4 4-6 observed short wood boundary","W4 4-6 isolated mustard curve"})
t.update({"W5 purple lower grass-to-cloud ramp","W5 purple upper cloud-to-mine ramp","W5 ochre mine road 5-3 inlet","W6 purple ramp into 6-1","W6 red ramp out of 6-1 cloud","W6 red water to cloud ramp 6-2","W6 red sky to 6-2 space shelf"})
t.update({"W4 PROVISIONAL short 4-5 to 4-6 under-card tarmac","W5 purple plank rising into 5-4 grass","W5 matching grass-to-cloud wooden ramp","W5 matching cloud-to-red wooden ramp","W6 tail red ramp 6-3 to clouds","W6 tail 6-4 opposite red ramp","W6 tail 6-6 golden plateau elbow"})
assert t<=names,t-names
assert all(len(bpy.data.objects[n].data.polygons)>0 for n in t)
p=f.with_name('검증.json')
d=json.loads(p.read_text());d['geometry_glb_reimport_objects']=len(meshes);d['geometry_glb_contains_full_region_ramps']=True
p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
