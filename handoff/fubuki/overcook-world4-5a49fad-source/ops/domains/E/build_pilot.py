"""Build the provisional E kitchen and prop library with Blender in background mode."""
import json
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "build/submissions/E-layout-pilot/1"


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8-sig"))


def write(path, obj):
    target = ROOT / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


plan = read("design/map/layout-proposal.json")
palette = read("design/palette.json")
colors = {**palette["environment"], **palette["ingredients"],
          "charcoal": "#344345", "glaze": "#4E8080", "broth": "#A94524",
          "brass": "#C59A5E", "leaf": "#548536", "grout": "#8D8175"}
presets = read("art/materials/material-presets.json")["materials"]
mesh_cache = {}


def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh_cache.clear()
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.preferences.filepaths.save_version = 0


def material(key):
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    mat = bpy.data.materials.new(key)
    rgb = [int(colors[key][i:i+2], 16) / 255 for i in (1, 3, 5)]
    rgba = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb] + [1]
    preset = next((v for v in presets.values() if v.get("baseColor") == colors[key]), {})
    mat.diffuse_color = rgba
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Metallic"].default_value = preset.get("metalness", 0)
    shader.inputs["Roughness"].default_value = preset.get("roughness", .65)
    return mat


def xyz(web):
    x, y, z = web
    return (x, -z, y)


def node(name, mesh=None, pos=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = parent
    obj.location = xyz(pos)
    if mesh is None:
        obj.empty_display_size = .07
    return obj


def shape(parent, name, pos, dims, color, kind="box", bevel=.018):
    key = (kind, dims, color, bevel)
    if key not in mesh_cache:
        bm = bmesh.new()
        x, y, z = dims
        if kind == "box":
            bmesh.ops.create_cube(bm, size=1)
        elif kind == "oval":
            bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=.5)
        else:
            bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=.5, radius2=.5, depth=1)
        bmesh.ops.transform(bm, matrix=Matrix.Diagonal((x, z, y, 1)), verts=list(bm.verts))
        if kind == "box" and bevel:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(dims)*.23),
                            segments=2, affect="EDGES")
        if kind == "oval":
            for face in bm.faces:
                face.smooth = True
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(material(color))
        mesh_cache[key] = mesh
    return node(name, mesh_cache[key], pos, parent)


def turned(parent, name, profile, color):
    """Revolve a radius/height section; single center vertices close the caps."""
    count = 32
    verts, faces, rings = [], [], []
    for radius, height in profile:
        ring = []
        for j in range(count if radius else 1):
            angle = j * 2 * math.pi / count
            ring.append(len(verts))
            verts.append((radius * math.cos(angle), radius * math.sin(angle), height))
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        for j in range(count):
            k = (j + 1) % count
            if len(lo) == 1:
                faces.append((lo[0], hi[k], hi[j]))
            elif len(hi) == 1:
                faces.append((lo[j], lo[k], hi[0]))
            else:
                faces.append((lo[j], lo[k], hi[k], hi[j]))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.materials.append(material(color))
    return node(name, mesh, parent=parent)


def ingredient(parent, kind, pos=(0, 0, 0)):
    x,y,z = pos
    def ball(name, dx, dy, dz, dims, color):
        return shape(parent, name, (x+dx,y+dy,z+dz), dims, color, "oval")
    if kind == "tomato":
        ball("skin",0,.105,0,(.27,.21,.26),"tomato_whole")
        for i in range(3):
            leaf=ball("calyx",0,.207,0,(.14,.018,.035),"leaf")
            leaf.rotation_euler.z=i*math.pi/3
    elif kind == "lettuce":
        ball("heart",0,.11,0,(.22,.21,.22),"lettuce_chopped_inner")
        for i in range(7):
            angle=i*math.tau/7
            leaf=ball("outer_leaf",.075*math.cos(angle),.095,.075*math.sin(angle),
                      (.15,.19,.11),"lettuce_whole")
            leaf.rotation_euler.z = -angle
    else:
        ball("stem",0,.075,0,(.105,.15,.105),"mushroom_stem_slice")
        ball("cap",0,.151,0,(.24,.14,.24),"mushroom_cap")


def build_station(st):
    p = node(st["id"], pos=st["position"])
    typ = st["module"]
    w = len(st.get("grid_span", [None]))
    def box(name,pos,size,mat):
        return shape(p,name,pos,size,mat)
    box("plinth",(0,.07,0),(w-.10,.14,.86),"charcoal")
    box("carcass",(0,.41,0),(w-.05,.60,.91),"counter_side_wood")
    for i in range(w):
        x=i-(w-1)/2
        box("drawer",(x,.54,.461),(.83,.19,.035),"counter_top_wood")
        box("pull",(x,.545,.49),(.27,.036,.045),"brass")
        box("panel",(x,.275,.46),(.82,.26,.027),"counter_side_wood")
    if typ == "sink_double_visual":
        box("sink_bed",(0,.70,0),(w,.09,.98),"stainless_metal")
        for z in (-.405,.405):
            box("rim",(0,.755,z),(w,.09,.19),"stainless_metal")
        for x in (-.94,0,.94):
            box("divider",(x,.755,0),(.12,.09,.65),"stainless_metal")
        for x in (-.46,.46):
            shape(p,"drain",(x,.749,0),(.10,.008,.10),"charcoal","disc")
        box("tap_post",(0,.975,-.36),(.076,.35,.075),"stainless_metal")
        box("tap_spout",(0,1.12,-.22),(.08,.07,.32),"stainless_metal")
    else:
        box("worktop",(0,.75,0),(w-.006,.10,.994),"counter_top_wood")
    if typ == "counter_chop":
        wp=st["work_point"]
        box("board",(0,.82,wp[2]-st["position"][2]),(.80,.04,.67),"cutting_board_wood")
    if typ == "counter_stove":
        # Burner is inset flush with the countertop.
        shape(p,"burner",(0,.798,0),(.52,.004,.52),"charcoal","disc")
        for x in (-.19,.19):
            shape(p,"dial",(x,.57,.492),(.095,.08,.05),"charcoal","oval")
    if typ == "ingredient_crate":
        for x in (-.37,.37):
            box("bin_side",(x,.878,0),(.065,.156,.72),"crate_wood")
        for z in (-.34,.34):
            box("bin_rail",(0,.88,z),(.69,.16,.055),"crate_wood")
        for x,z in ((-.19,-.14),(.17,-.10),(-.16,.15)):
            ingredient(p,st["ingredient"],(x,.80,z))
    node("surface_"+st["id"],pos=(0,.8,0),parent=p)
    if "work_point" in st:
        node("work_point",pos=(0,.84,.08),parent=p)


def combine_static_meshes():
    # Source .blend keeps editable modules. Batch by material for the web copy.
    groups = {}
    for obj in bpy.context.scene.objects:
        if obj.type=="MESH":
            groups.setdefault(obj.data.materials[0].name, []).append(obj)
    for name, objects in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objects:
            world=obj.matrix_world.copy()
            obj.parent=None
            obj.matrix_world=world
            obj.select_set(True)
        active=objects[0]
        active.data=active.data.copy()
        bpy.context.view_layer.objects.active=active
        if len(objects)>1:
            bpy.ops.object.join()
        active.name="batch_"+name


def export(name):
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+".glb")),export_format="GLB",
        export_yup=True,export_animations=False,export_cameras=False,export_lights=False)


def kitchen():
    scene()
    shape(None,"slab",(0,-.085,0),(10,.13,8),"grout")
    for row in range(plan["grid"]["rows"]):
        for col in range(plan["grid"]["columns"]):
            color="floor_tile_dark" if (row+col)%2 else "floor_tile_light"
            shape(None,"tile",(col-4.5,-.014,row-3.5),(.987,.028,.987),color,bevel=.005)
    for wall in plan["perimeter_walls"]:
        pairs=list(zip(wall["aabb_min"],wall["aabb_max"]))
        pos=tuple((a+b)/2 for a,b in pairs)
        dims=tuple(b-a for a,b in pairs)
        shape(None,wall["id"],pos,dims,"wall_plaster_warm" if wall["type"]=="half_wall" else "perimeter_curb")
    for st in plan["stations"]:
        build_station(st)
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"kitchen.blend"))
    combine_static_meshes()
    export("kitchen")
    write("data/environment-manifest.json",{**plan,"owner":"E","sourceLayout":"design/map/layout-proposal.json",
        "specRev":"T03-v0.1","status":"PROVISIONAL","isProxy":True})


def props():
    scene()
    specs=[]
    def start(name,category,grip_height):
        root=node(name)
        root.location.x=len(specs)*.72
        anchor=lambda y: {"position":[0,y,0],"quaternion":[0,0,0,1]}
        spec={"propId":name,"category":category,"defaultSocket":"hand_r_socket" if name=="knife" else "carry_socket",
              "gripAnchor":anchor(grip_height),"restAnchor":anchor(0)}
        if category=="ingredient_whole":
            spec["choppedVariantPropId"]=name.replace("_whole","_chopped")
        specs.append(spec)
        return root
    p=start("pot","vessel",.14)
    turned(p,"enameled_pot",[(0,0),(.17,0),(.20,.025),(.21,.25),(.216,.28),(.196,.28),(.185,.045),(0,.045)],"glaze")
    shape(p,"soup",(0,.225,0),(.382,.008,.382),"broth","disc")
    for x in (-.234,.234):
        shape(p,"pot_ear",(x,.19,0),(.11,.045,.115),"charcoal")
    p=start("plate","vessel",.032)
    turned(p,"stoneware",[(0,0),(.14,0),(.23,.034),(.24,.05),(.22,.057),(.15,.024),(0,.024)],"ceramic_plate")
    p=start("knife","tool",.033)
    shape(p,"wood_handle",(0,.033,0),(.07,.066,.165),"counter_side_wood")
    shape(p,"blade",(0,.018,.182),(.087,.029,.225),"stainless_metal")
    for kind,flesh in (("tomato","tomato_chopped_flesh"),("lettuce","lettuce_chopped_inner"),("mushroom","mushroom_stem_slice")):
        p=start(kind+"_whole","ingredient_whole",.10)
        ingredient(p,kind)
        p=start(kind+"_chopped","ingredient_chopped",.038)
        for i,(x,z) in enumerate(((-.07,-.05),(.04,-.065),(.075,.027),(-.02,.075),(-.09,.035))):
            cut=shape(p,"cut",(x,.034,z),(.09,.068,.075),flesh,"oval" if kind=="mushroom" else "box")
            cut.rotation_euler.z=.6*i
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"props.blend"))
    for spec in specs:
        bpy.data.objects[spec["propId"]].location=(0,0,0)
    export("props")
    write("data/prop-manifest.json",{"schemaVersion":"1.0","specRev":"T03-v0.1","isProxy":True,
        "status":"PROVISIONAL","props":specs})


if __name__=="__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    kitchen()
    props()
