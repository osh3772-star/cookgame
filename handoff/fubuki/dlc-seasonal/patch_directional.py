import bpy
from pathlib import Path
D=Path(__file__).resolve().parent
s=bpy.context.scene
t=bpy.data.texts['START_HERE.py'];src=(D/'START_HERE.py').read_text()
compile(src,t.name,'exec');t.clear();t.write(src);t.cursor_set(0);t.use_module=False
s['keyboard_control_mode']='WASD or arrows directly select screen XY direction; diagonals normalized; Space brake; R reset'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Winter_Wonderland_1-1_1-2_Directional.blend'),compress=True)
