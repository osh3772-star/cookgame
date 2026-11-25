import bpy,json,pathlib
from mathutils import Vector
from mathutils.bvhtree import BVHTree
P=pathlib.Path(__file__).resolve().parents[1]
S=P/'first_pass'; result={}
def reopen(rel):
 bpy.ops.wm.open_mainfile(filepath=str(S/rel));bpy.context.view_layer.update()
def mesh_bvh(predicate):
 points=[];faces=[];names=[]
 for o in bpy.context.scene.objects:
  if o.type!='MESH' or not predicate(o.name):continue
  ob=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m=ob.to_mesh();off=len(points)
  points.extend(o.matrix_world @ v.co for v in m.vertices)
  for po in m.polygons:faces.append(tuple(off+i for i in po.vertices));names.append(o.name)
  ob.to_mesh_clear()
 b=BVHTree.FromPolygons(points,faces)
 def cast(x,y,z=2):
  f,_,i,_=b.ray_cast(Vector((x,y,z)),Vector((0,0,-1)))
  return (names[i],f.z) if f is not None else (None,None)
 return cast
reopen('story44/s44-two-crossings-study-v01.blend')
b=mesh_bvh(lambda n: not n.startswith('REF_'))
h=[]
for i in (1,2):
 a=bpy.data.objects[f'Reuse_OriginalBridge_{i}']
 for o in a.children_recursive:
  if 'Log_' not in o.name:continue
  vv=[o.matrix_world@Vector(p) for p in o.bound_box];x=(min(p.x for p in vv)+max(p.x for p in vv))*.5
  assert b(x,a.location.y)[0]==o.name
  h.append(b(x,a.location.y)[1])
result['4-4 deck top through explicit study without reference floor']={'log_top_hits':len(h),'range_m':[min(h),max(h)]}
reopen('story51/s51-plank-lanes-v01.blend');b=mesh_bvh(lambda n:n.startswith(('S51_Plank_','S51_Fastener_','S51_Outer','S51_End')))
inside=outside=0
for y in [-1.48,-1.14,-.78,-.42,0,.34,.69,1.05,1.40,1.75,2.10]:
 for x in [-.29,-.12,0,.12,.29]:
  assert b(x,y)[0] is None;inside+=1
for o in bpy.context.scene.objects:
 if o.type=='MESH' and o.name.startswith('S51_Plank_'):
  assert b(o.location.x,o.location.y)[0]==o.name;outside+=1
result['5-1 working strip remains separate']={'empty_center_hits_expected_none':inside,'board_centers_hits':outside}
reopen('story52/s52-burner-housing-v01.blend');b=mesh_bvh(lambda n:n.startswith('S52_'))
check=0
for x in (-.225,-.15,-.075,0,.075,.15,.225):
 for y in (-.225,-.15,-.075,0,.075,.15,.225):
  assert b(x,y)[0] is None;check+=1
result['5-2 center open']={'Downward BVH rays through open center':check}
(P/'qa_rounds/ROUND2-contact.json').write_text(json.dumps(result,indent=2)+'\n')
print(result)
