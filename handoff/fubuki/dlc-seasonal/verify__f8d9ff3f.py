import bpy,math,json,struct,hashlib
from mathutils import Vector
from pathlib import Path
D=Path(__file__).resolve().parent
ms={'north_table_purple':([163,31],'purple'),'north_table_green':([166,64],'green'),'west_table_east_purple':([144,93],'purple')}
def root(o):
 while o.parent:o=o.parent
 return o
def markers(sc):
 obs=[o for o in sc.objects if o.name in ms]
 assert len(obs)==3
 for o in obs:
  xy,t=ms[o.name];x,y=xy
  assert o.type=='EMPTY' and list(o['pixel_xy'])==xy and o['tone']==t
  assert max(abs(o.location.x-(x-149)*.022),abs(o.location.y-(63-y)*.022))<1e-5
def skin(sc):
 arms=[o for o in sc.objects if o.type=='ARMATURE']
 assert len(arms)==3
 for a in arms: assert set(a.data.bones.keys())=={'root','body','head','wrist_L','wrist_R'}
 counts={}
 for a in arms:
  meshes=[o for o in sc.objects if o.type=='MESH' and any(m.type=='ARMATURE' and m.object==a for m in o.modifiers)]
  assert len(meshes)==23 and all(root(o)==root(a) for o in meshes)
  counts[root(a).name]=len(meshes)
 assert set(counts)==set(ms)
 return arms,counts
s=bpy.context.scene
assert (s.name,s.render.fps,s.frame_start,s.frame_end)==('versus-gourmet-galaxy',24,1,49)
im=bpy.data.objects['Packed source HUD 03m27'].data
assert bytes(im.packed_file.data)==(D/'evidence/Gourmet_Galaxy_gameplay_crop.png').read_bytes() and tuple(im.size)==(950,535)
markers(s);rigs,blend_counts=skin(s);qa={}
expected_heading={'north_table_purple':(-.07,-.998),'north_table_green':(.08,.997),'west_table_east_purple':(-.99,.14)}
def headings(rigs):
 for a in rigs:
  front=(a.matrix_world.to_3x3()@Vector((0,-1,0))).normalized(); hx,hy=expected_heading[root(a).name]
  assert max(abs(front.x-hx),abs(front.y-hy),abs(front.z))<.001
headings(rigs)
for a in rigs:
 chair=bpy.data.objects[root(a).name+'__QA_chair']
 assert max(abs(x-y) for u,v in zip(a.matrix_world,chair.matrix_world) for x,y in zip(u,v))<1e-6
for rig in rigs:
 values=[]
 for f in (1,13,37,49):
  s.frame_set(f);values.append(round(math.degrees(rig.pose.bones['head'].rotation_euler.z),4))
 assert values in [[0,4,-4,0],[0,-4,4,0]],values
 qa[root(rig).name]=values
assert sum(o.type=='MESH' and '__QA_' in o.name and o.parent and o.parent.name.endswith('__QA_chair') for o in s.objects)==24
def load(n):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(D/n))
 scene=bpy.context.scene;markers(scene);return scene
s=load('versus-gourmet-galaxy_northwest_markers.glb')
assert len(s.objects)==3
filename='versus-gourmet-galaxy_northwest_diners.glb'
s=load(filename);imported,counts=skin(s);headings(imported)
assert not any('QA only' in o.name or '__QA_chair' in o.name for o in s.objects)
content=(D/filename).read_bytes();g=json.loads(content[20:20+struct.unpack_from('<I',content,12)[0]])
assert len(g['skins'])==3 and {len(k['joints']) for k in g['skins']}=={5}
assert len(g['animations'])==3 and all('not_source_motion' in clip['name'] for clip in g['animations'])
(D/'validation.json').write_text(json.dumps(dict(blender=bpy.app.version_string,blend_reopened=True,packed_crop_byte_exact=True,chairs_for_preview_only=3,skinned_meshes_blend=blend_counts,qa_head_degrees_1_13_37_49=qa,skinned_meshes_glb_roundtrip=counts,marker_glb_empties=3,bones_per_rig=5,test_animations=[clip['name'] for clip in g['animations']],reused_sha256={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (D/'reuse').glob('*.glb')},game_applied=False),indent=2)+'\n')
