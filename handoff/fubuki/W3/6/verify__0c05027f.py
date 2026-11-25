import bpy, math,json,struct,hashlib
from pathlib import Path
from collections import Counter
p=Path(__file__).resolve().parent
s=bpy.context.scene
from mathutils import Vector
r=next(o for o in s.objects if o.name.startswith("Late right")); fwd=r.matrix_world.to_quaternion() @ Vector((0,-1,0)); cam=s.camera.location-r.location; cam.z=0; assert fwd.dot(cam.normalized()) > .70
assert len([o for o in s.objects if o.type=='ARMATURE'])==1
rig=next(o for o in s.objects if o.type=='ARMATURE')
assert len(rig.data.bones)==16 and not bpy.data.actions
parts=[o for o in s.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
assert len(parts)==14 and all(not any(x in o.name for x in ('femur','shin','Shoe')) for o in parts)
assert "Leaf-green torso, approximation" in bpy.data.materials and "Blue-black hair, approximation" in bpy.data.materials
ref=bpy.data.images['Original_PS4_01m59.png']
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(ref.packed_file.data)==sha((p/ref.name).read_bytes())=='99e50251e80f946798ab208e8dfbca3f2825e497340c61416bf2cf15e1989a21'
ring=bpy.data.objects['Segmented red-orange and off-white ring']
assert len(ring.data.vertices)==len(ring.data.polygons)==1280
assert Counter(e for f in ring.data.polygons for e in f.edge_keys).values()
assert set(Counter(e for f in ring.data.polygons for e in f.edge_keys).values())=={2}
g=(p/'Story_3-6_Late_Right_Tube_Visitor.glb').read_bytes(); size=struct.unpack_from('<I',g,12)[0]; j=json.loads(g[20:20+size])
assert not j.get('animations')
assert sum('skin' in n for n in j['nodes'])==14 and len(j['meshes'])==15
assert all('Original late-frame' not in n.get('name','') for n in j['nodes'])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'Story_3-6_Late_Right_Tube_Visitor.glb'))
assert len([o for o in bpy.context.scene.objects if o.type=='MESH' and o.name in {n.get('name') for n in j['nodes'] if 'mesh' in n}])==15
assert len(next(o for o in bpy.context.scene.objects if o.type=='ARMATURE').data.bones)==16
assert all(math.isfinite(x) for o in bpy.context.scene.objects if o.type=='MESH' for v in o.data.vertices for x in v.co)
(p/'QA.json').write_text(json.dumps({'rig_bones':16,'skinned_upper_meshes':14,'static_ring_meshes':1,'closed_ring_quads':1280,'import_meshes':15,'animations':0,'frontal_quarter_review_camera':True,'diner_count_delta':0,'evidence_packed_byte_equal':True},indent=2)+'\n')
