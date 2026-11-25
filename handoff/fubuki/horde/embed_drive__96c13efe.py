import bpy,math
from mathutils import Vector
from pathlib import Path
P=Path(__file__).resolve().parent;s=bpy.context.scene
truck=s.objects['QA truck movable root'];truck.animation_data_clear()
road=bpy.data.collections['Lanes'];road.name='MAP_Roads'
terrain=bpy.data.collections.new('MAP_Terrain');s.collection.children.link(terrain)
# Route-only collision: visual grave shelf remains outside adapter, no cross-country shortcuts/join.
for n in ('START_HERE.py','drive_core.py','pilot_collision.py'):
 text=bpy.data.texts.new(n);text.write((P/n).read_text())
import json
d=json.loads((P/'route_geometry.json').read_text())
v=list(map(Vector,d['samples_world']));q=v[0].lerp(v[1],.52)
s['horde_direct_spawn']=tuple(q+Vector((0,0,.025)));axis=v[2]-v[0]
s['horde_direct_yaw']=math.atan2(-axis.x,axis.y)
s.frame_set(1);truck.location=s['horde_direct_spawn'];truck.rotation_euler.z=s['horde_direct_yaw']
c=bpy.data.collections['Stops'];m=bpy.data.materials['Stage numbers']
for id,idx in d['stage_samples'].items():
 f=bpy.data.curves.new('Nearby '+id,'FONT');f.body='STAGE '+id.removeprefix("horde-");f.size=.61;f.align_x='CENTER';f.materials.append(m)
 o=bpy.data.objects.new('Nearby::'+id,f);c.objects.link(o);o.location=v[idx]+Vector((.25,1.03,.055));o.hide_set(id!='horde-1-1');o.hide_render=id!='horde-1-1'
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   sp=area.spaces.active;sp.region_3d.view_perspective='CAMERA';sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
  elif area.type=='TEXT_EDITOR':area.spaces.active.text=bpy.data.texts['START_HERE.py']
s['horde_direct_scope']='Independent visible 1-1→1-3. Route-only collision and stage label, no Stage entry connection, F3 after manual registration.'
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Horde_Story_W1_Directional.blend'))
