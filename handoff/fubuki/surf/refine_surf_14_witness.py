import bpy,json
from mathutils import Vector
from pathlib import Path
p=Path(__file__).resolve().parent;s=bpy.context.scene
assert s['surf_13_14_under_card_provisional'] and s.objects.get('Stop::1-4') and not s.objects.get('Stop::2-1')
path=[Vector(v) for v in json.loads(s['surf_13_14_extension_path'])]
oldname='Surf 1-4 tan wedge beneath card provisional centerline'
road=s.objects[oldname]
trim=next(o for o in s.objects if o.name.startswith(oldname+' trim'))
# Same end positions and elevation; gently adjust horizontal inner points to
# match the newly exposed amber road east of the teal shop. No new link.
q=path[-7:]
assert len(road.data.vertices)==len(trim.data.vertices)==14
updates=[q[0],Vector((16.22,-19.49,.353)),Vector((16.66,-19.78,.353)),Vector((17.15,-20.01,.353)),Vector((17.65,-20.18,.353)),q[-2],q[-1]]
full=[path[-8]]+updates
for j,v in enumerate(updates):
 i=j+1
 d=(full[min(i+1,len(full)-1)]-full[max(i-1,0)]).normalized()
 n=Vector((-d.y,d.x,0)).normalized()
 hw=.76 if j in (0,6) else .62
 for k,sgn in enumerate((-1,1)):
  road.data.vertices[2*j+k].co=v+sgn*hw*n
  trim.data.vertices[2*j+k].co=v+sgn*(hw+.065)*n-Vector((0,0,.009))
road.data.update();trim.data.update()
road.name='Surf 1-4 Kevin-angle witnessed amber arrival'
trim.name=road.name+' trim visual'
road['source']='Native standalone PS4 Kevin 1 selection; exposes same 1-4 S to flag with short scenic shop occlusion.'
road['registration']='Approximate .blend scale/height; not a pixel observation beneath the physical shop.'
path[-7:]=updates
s['surf_13_14_extension_path']=json.dumps([list(v) for v in path])
s['surf_14_arrival_witness']='Original Surf Kevin 1 selection confirms same road, turns southeast behind turquoise shop and emerges at 1-4 flag. No next numbered join.'
s['surf_13_14_under_card_provisional']=False
del s['scope']
s['scope']='Surf 1-2→1-3→1-4, direct WASD/arrows; Kevin source confirms 1-4 arrival, not a Kevin or W2 drive connection.'
im=bpy.data.images.load(str(p/'원작'/'kevin-standalone-ps4.jpg'));im.pack()
col=s.collection.children['SURF 1-2→1-3 · embedded sources']
o=bpy.data.objects.new('Native Surf Kevin 1 alternate angle route witness',None);col.objects.link(o);o.empty_display_type='IMAGE';o.data=im;o.hide_render=True;o.hide_viewport=True
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Surf_1-2_1-4_Direct_Kevin_Angle_Study.blend'))
