"""Optional occlusion-limited 4-5 / 4-6 connector for a separate BLEND."""
import bpy, json, os, math
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
s=bpy.context.scene
assert s.get('w4_extension') and not s.get('w4_45_46_provisional')
roads=s.collection.children['MAP_Roads']
scenic=s.collection.children['WORLD 4 · marsh city curve and isolated 4-6']
a=[Vector(v) for v in json.loads(s['w4_extension_path'])]
b=[Vector(v) for v in json.loads(s['w4_isolated_46_path'])]
ex=a[-1]
direction=(ex-a[-2]).normalized()
# Lowermost photographed 4-6 asphalt is inside the 4-5 truck's screen
# footprint after alignment, not a remotely spaced end. Restage the original
# local 4-6 mesh (the trial formerly placed it separately for inspection).
# Restrict the candidate centerline to 1.42 local units (~one truck length).
start=ex+1.42*direction
shift=start-b[0]
assert abs(shift.z)<1e-5
keep=[]
for o in s.objects:
 n=o.name
 if (
  n.startswith(('W4 4-6 ','W4 flag brass 4-6','W4 flag mast 4-6','W4 pennant 4-6',
                'W4 ground glyph 4-6','W4 urban pink tree trunk 2','W4 urban pink tree crown 2-',
                'W4 4-6 mustard plank divider','W4 visible yellow mine ore 2','W4 visible yellow mine ore 3'))
  or n in {'Stop::story-4-6','W4_QA_ISOLATED_46'}
  or '4-6 underside' in n
  or n.startswith(('W4 broken rail cart 2','W4 broken rail cart 3','W4 short isolated rail 2','W4 short isolated rail 3',
                    'W4 short rail tie 2','W4 short rail tie 3'))
 ):
  o.location+=shift
  keep.append(n)
assert len(keep)>=36 and all(n in keep for n in [
 'Stop::story-4-6','W4_QA_ISOLATED_46','W4 4-6 observed isolated gray approach crop',
 'W4 4-6 bounded mustard terrace','W4 4-6 separate green approach shelf'])
b=[q+shift for q in b]
s['w4_isolated_46_path']=json.dumps([list(v) for v in b])
# Copy seam widths and endpoint directions from unchanged road meshes so
# Blender's BVH has no lateral V-gap when the wheels cross the tangent joins.
end_dir=(b[1]-b[0]).normalized()
corner=ex.lerp(start,.53)
corner.x+=.084
points=[ex,corner,start]
def n(v):return Vector((-v.y,v.x,0)).normalized()
normals=[n(direction),n(start-ex),n(end_dir)]
v=[]
for q,nn,w in zip(points,normals,[.77,.75,.77]):
 v.extend((tuple(q-nn*w),tuple(q+nn*w)))
mesh=bpy.data.meshes.new('W4 candidate under selected truck seam');mesh.from_pydata(v,[],[(0,2,3,1),(2,4,5,3)]);mesh.update()
mesh.materials.append(bpy.data.materials['W1 grey road'])
o=bpy.data.objects.new('W4 PROVISIONAL short 4-5 to 4-6 under-card tarmac',mesh)
roads.objects.link(o)
o['origin']='PS4 4-5/4-6 camera registration; exposed pavement projects into 4-5 selected truck.'
o['uncertainty']='Sub-truck centerline only inferred; no claim of direct capture or native coordinates.'
s['w4_45_46_provisional']=True
s['w4_45_46_moved_objects']=json.dumps(sorted(keep))
s['w4_45_46_candidate_length']=sum((l-r).length for l,r in zip(points,points[1:]))
s['w4_45_46_candidate_path']=json.dumps([list(q) for q in points])
s['w4_45_46_shift']=shift.to_tuple()
s['w4_extension_scope']='Visible W4 4-1 to 4-5 plus separately tested/optional PROVISIONAL under-card 4-5 to relocated 4-6. Castle-W4 not built.'
t=bpy.data.texts['START_HERE.py'];txt=t.as_string()
txt=txt.replace('Inspect isolated 4-6 (4-5 join unverified)','Inspect 4-6 (4-5 under-card join provisional)')
compile(txt,'START_HERE.py','exec');t.clear();t.write(txt)
bpy.ops.wm.save_as_mainfile(filepath=os.environ.get('W4_SHORT_OUTPUT',str(p/'Story_W4_45_46_Under_Card_Candidate.blend')))
