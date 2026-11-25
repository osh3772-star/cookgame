import bpy
from pathlib import Path
p=Path(__file__).parent
for n in ['drive_core.py','pilot_collision.py']:
 (p/n).write_text(bpy.data.texts[n].as_string())
