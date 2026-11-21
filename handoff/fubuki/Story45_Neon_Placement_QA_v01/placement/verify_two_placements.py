import bpy,json,hashlib,math
from pathlib import Path
from mathutils import Vector
from PIL import Image, ImageDraw
p=Path.cwd(); out=p/'placement'
asset=p/'story45-sushi-neon-v01.glb'; source=p/'maxresdefault.jpg'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(asset))
north=bpy.data.objects['S45_NejiSushi_Neon']
north.name='S45_NejiSushi_North_DEV'
east=north.copy(); east.name='S45_NejiSushi_East_DEV';bpy.context.scene.collection.objects.link(east)
for ob in list(north.children):
 dup=ob.copy();dup.name=f'East_{ob.name}';bpy.context.scene.collection.objects.link(dup);dup.parent=east
north.location=(0,4.16,1.55)
east.location=(6.26,-.55,1.55); east.rotation_mode="XYZ"; east.rotation_euler.z=-math.pi/2
bpy.context.view_layer.update()
def aabb(r):
 vs=[ch.matrix_world@Vector(pt) for ch in r.children if ch.type=='MESH' for pt in ch.bound_box]
 return [[round(op(v[i] for v in vs),4) for i in range(3)] for op in (min,max)]
assert len(north.children)==len(east.children)==12
assert {m.data.as_pointer() for m in north.children}=={m.data.as_pointer() for m in east.children}
n,e=aabb(north),aabb(east)
print("BOUNDS",n,e,"ROT",list(north.rotation_euler))
assert n[0][1] > 3.9 and e[0][0] > 6.0
assert abs(n[1][1]-4.16)<1e-5 and abs(e[1][0]-6.26)<1e-5
# Export Blender basis as proposed runtime placements (three.js X,Y,Z).
d={'scope':'offline asset fixture only; pose values are DEV, not measured from game',
'input_glb_sha256':hashlib.sha256(asset.read_bytes()).hexdigest(),'shared_mesh_data':12,
'instances':[{'id':'north','three_position':[0,1.55,-4.16],'rotation_y_deg':0,'blender_aabb':n}, {'id':'east','three_position':[6.26,1.55,.55],'rotation_y_deg':-90,'blender_aabb':e}],
'dev_move_bounds_xz':[-6,6,-3.9,3.9],'min_planar_clearance_u':{'north':round(n[0][1]-3.9,4),'east': round(e[0][0]-6,4)},
'runtime_tested':False,'unverified':['wall anchor alignment','mount height','UI occlusion','camera readability','standalone game GLB loading']}
(out/'placement_verification.json').write_text(json.dumps(d,indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'story45-sign-placement-qa.blend'))
im=Image.open(source).convert('RGB')
o=Image.new('RGB',(1280,750),'#121928');o.paste(im,(0,30));dr=ImageDraw.Draw(o)
dr.text((12,9),'ORIGINAL GAME FRAME 02:16 | North and east sign positions; annotations only',fill='white')
dr.rounded_rectangle((500,80,748,129),radius=5,outline='#75edff',width=4)
dr.line([(1158,224),(1203,216),(1279,342),(1279,470),(1263,475),(1158,248),(1158,224)],fill='#b1ff87',width=4)
dr.text((530,49),'NORTH / FRONT',fill='#75edff')
dr.text((1152,185),'EAST / ANGLED',fill='#b1ff87')
o.save(out/'STORY45_TWO_SIGN_SOURCE.jpg',quality=91)
