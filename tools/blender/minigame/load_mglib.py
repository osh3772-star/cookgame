# Prelude for MCP execute_code: (re)load mglib as a module inside Blender.
import sys, types
_p = r"C:/Users/eric5/OneDrive/Desktop/오버쿡/tools/blender/minigame/mglib.py"
_m = types.ModuleType("mglib")
_m.__file__ = _p
exec(compile(open(_p, encoding="utf-8").read(), _p, "exec"), _m.__dict__)
sys.modules["mglib"] = _m
