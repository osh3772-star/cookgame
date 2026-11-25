from pathlib import Path
import bpy
from mathutils import Vector
D=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(D/'Overcooked2_Chinese_New_Year_Seated_Customer_Zones_v22.blend'),load_ui=False)
for sc in bpy.data.scenes:
 bpy.context.window.scene=sc
 sc.render.engine='BLENDER_WORKBENCH'; sh=sc.display.shading; sh.light='STUDIO';sh.color_type='MATERIAL';sh.show_object_outline=False;sh.show_shadows=True;sh.show_cavity=True
 sc.render.resolution_x=780;sc.render.resolution_y=370;sc.render.resolution_percentage=100; sc.render.image_settings.file_format='PNG'
 anchors=[o.location for o in sc.objects if "__visible_seat_" in o.name and o.type=="EMPTY"]
 target=sum(anchors,Vector())/len(anchors);target.z=.50
 sc.camera.location=target+Vector((0,-5,7));sc.camera.rotation_euler=(target-sc.camera.location).to_track_quat("-Z","Y").to_euler()
 sc.camera.data.ortho_scale=max(3.2,max(o.x for o in anchors)-min(o.x for o in anchors)+1.6)
 sc.frame_set(13);sc.render.filepath=str(D/f'{sc.name}__Blender.png')
 bpy.ops.render.render(write_still=True)
