"""Author the two Story 1–6 sets and the socket-local prop library in Blender B."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_pilot as kit
from build_pilot import ingredient, material, node, shape, turned, xyz

OUT = kit.ROOT / "build/submissions/story-1-6/1"
CONTRACT = kit.read("ops/domains/W/story-1-6-handoff-contracts.json")
ASSETS = CONTRACT["astraE_requiredAssets"]
kit.colors.update({
    "deck": "#c69966", "deck_gold": "#d9ad78", "deck_amber": "#b88454",
    "mahogany": "#704636", "edge": "#413331", "rope": "#e6c895", "copper": "#ae6846",
    "enamel": "#39716c", "aqua": "#80b9ad", "iron": "#334750", "steel": "#b7c7c8",
    "gold": "#edba70", "tile": "#9ca3af", "tile_mist": "#b1b7b9", "tile_slate": "#8b979f",
    "mortar": "#54616c", "ink": "#1e3545", "indigo": "#394d73", "linen": "#f4ddae",
    "lantern": "#ee7854", "neon": "#38bdf8", "plum": "#896987", "mint": "#a2cbbb",
    "peel": "#2f855a", "flesh": "#68d391", "seeds": "#d8ea9f", "weed": "#25443e",
    "vein": "#44685b", "rice": "#f8efd6", "bag": "#d7b27b", "mud": "#78350f",
    "sauce": "#92400e", "porcelain": "#f5f4f0", "water": "#73b6bf"
})


def box(p, name, pos, dims, color, angle=0):
    obj = shape(p, name, pos, dims, color)
    obj.rotation_euler.z = angle
    return obj


def oval(p, name, pos, dims, color, angle=0):
    obj = shape(p, name, pos, dims, color, "oval")
    obj.rotation_euler.z = angle
    return obj


def disc(p, name, pos, dims, color):
    return shape(p, name, pos, dims, color, "disc")


def rod(p, name, start, end, radius, color):
    a, b = Vector(xyz(start)), Vector(xyz(end))
    obj = disc(p, name, tuple((a+b)/2 for a,b in zip(start,end)),
               (2*radius, (b-a).length, 2*radius), color)
    obj.rotation_euler = (b-a).to_track_quat('Z', 'Y').to_euler()
    return obj


def lathe(p, name, pos, profile, color):
    obj = turned(p, name, profile, color)
    obj.location = xyz(pos)
    return obj


PLATE = [(0,0),(.14,0),(.23,.026),(.245,.046),(.239,.053),(.214,.052),(.145,.023),(0,.023)]


def food(p, kind, pos=(0,0,0)):
    x,y,z = pos
    def at(a,b,c):
        return (x+a,y+b,z+c)
    if kind in ("lettuce_whole", "tomato_whole"):
        ingredient(p, kind.split("_")[0], pos)
    elif kind == "cucumber_whole":
        oval(p,"ribbed cucumber",at(0,.066,0),(.42,.132,.126),"peel",.21)
        for j in (-1,0,1):
            oval(p,"skin stripe",at(0,.129-abs(j)*.009,j*.025),(.29,.012,.009),"vein",.21)
        oval(p,"stem",at(-.20,.063,.042),(.033,.027,.029),"flesh")
    elif kind == "cucumber_chopped":
        for i,(a,c) in enumerate([(-.086,-.048),(0,.045),(.085,-.035)]):
            h=.025+i*.038
            disc(p,"dark rind",at(a,h,c),(.208,.05,.2),"peel")
            disc(p,"cut face",at(a,h+.026,c),(.173,.006,.166),"flesh")
            for j in range(3):
                t=j*math.tau/3
                oval(p,"seed cluster",at(a+.038*math.cos(t),h+.031,c+.035*math.sin(t)),(.033,.008,.016),"seeds",-t)
    elif kind == "nori":
        for j in range(3):
            box(p,"toasted nori",at(0,.009+j*.012,0),(.34,.016,.25),"weed",.04*j)
        for j in range(4):
            box(p,"pressed grain",at(.064*j-.10,.044,.01),(.008,.005,.19),"vein",.09)
    elif kind == "rice_raw":
        oval(p,"rice sack",at(0,.109,0),(.31,.22,.23),"bag")
        oval(p,"open lip",at(0,.19,0),(.244,.066,.161),"linen")
        for j in range(11):
            t=j*2.4
            r=.083*math.sqrt(j/11)
            oval(p,"dry grain",at(r*math.cos(t),.22,r*.65*math.sin(t)),(.044,.022,.021),"rice",t)
        box(p,"indigo band",at(0,.093,.106),(.18,.061,.02),"indigo")
    elif kind == "cooked_rice":
        lathe(p,"rice bowl",pos,[(0,0),(.09,0),(.14,.055),(.155,.102),(.15,.108),(.12,.085),(0,.085)],"enamel")
        oval(p,"steamed mound",at(0,.118,0),(.27,.118,.25),"rice")
        for j in range(15):
            t=j*2.4
            r=.113*math.sqrt(j/15)
            h=.118+.057*math.sqrt(max(0,1-(r/.132)**2))
            oval(p,"glossy grain",at(r*math.cos(t),h,r*math.sin(t)),(.042,.024,.023),"porcelain",t)
    elif kind == "sushi_cucumber":
        for a,c in [(-.091,-.073),(.085,-.06),(-.008,.088)]:
            disc(p,"nori wrap",at(a,.077,c),(.161,.154,.161),"weed")
            disc(p,"rice cross section",at(a,.156,c),(.141,.01,.141),"rice")
            box(p,"green filling",at(a,.164,c),(.065,.009,.06),"flesh",.38)
            box(p,"peel edge",at(a+.022,.167,c+.012),(.018,.008,.044),"peel",.38)
    elif kind == "dirty_plate":
        lathe(p,"glazed dish",pos,PLATE,"porcelain")
        for a,c,w,d,h,col in [(-.072,.036,.15,.078,.034,"mud"),(.079,-.057,.11,.072,.034,"sauce"),
                               (.113,.08,.084,.035,.04,"mud"),(-.006,.115,.04,.033,.034,"sauce")]:
            oval(p,"sauce stain",at(a,h,c),(w,.013,d),col,.5)
        for i in range(5):
            t=i*.34+1.2
            oval(p,"smeared rim",at(.181*math.cos(t),.047,.181*math.sin(t)),
                 (.074,.007,.014),"sauce",t)
    else:
        raise KeyError(kind)


def station(spec, restaurant):
    x,top,z=spec["position"]
    p=node(spec["stationId"],pos=(x,0,z))
    kind=spec["kind"]
    p["kind"]=kind
    p["stationId"]=p.name
    if "placementStatus" in spec:
        p["placementStatus"]=spec["placementStatus"]
    w=.85 if restaurant else .92
    box(p,"toe kick",(0,-.73,0),(w-.09,.13,.73),"iron")
    box(p,"cabinet",(0,-.39,0),(w-.045,.6,.78),"enamel" if restaurant else "mahogany")
    for side in (-1,1):
        box(p,"framed front",(0,-.43,side*.397),(w-.13,.42,.027),"aqua" if restaurant else "deck_amber")
        box(p,"recessed panel",(0,-.43,side*.414),(w-.23,.29,.018),"enamel" if restaurant else "mahogany")
        box(p,"drawer pull",(0,-.263,side*.434),(.21,.026,.035),"gold")
    box(p,"counter edge",(0,-.076,0),(w,.12,.83),"iron" if restaurant else "copper")
    box(p,"counter slab",(0,-.035,0),(w+.015,.07,.85),"tile_mist" if restaurant else "deck_gold")
    if kind=="chopping_board":
        box(p,"end grain board",(0,.018,0),(.68,.036,.53),"cutting_board_wood")
        for a in (-.25,.25):
            box(p,"breadboard end",(a,.038,0),(.022,.004,.50),"deck_amber")
        for j in range(3):
            box(p,"knife mark",(-.04+j*.045,.038,.025),(.009,.002,.18-j*.022),"deck_amber",.4)
    elif kind=="plate_spawn":
        for j in range(3):
            lathe(p,"clean plate rack",(0,.04*j,0),PLATE,"porcelain")
    elif kind=="plate_return":
        box(p,"return tray",(0,.018,0),(.73,.035,.66),"plum")
        for a in (-.30,.30):
            box(p,"guide",(a,.051,0),(.028,.045,.60),"steel")
        for a in (-.085,.085):
            box(p,"return chevron",(a,.041,.065),(.22,.009,.045),"linen",-.51 if a<0 else .51)
    elif kind=="service_pass":
        box(p,"pass belt",(0,.011,0),(.75,.022,.71),"iron")
        for j in range(7):
            rod(p,"rollers",(-.32,.038,-.265+j*.089),(.32,.038,-.265+j*.089),.031,"steel")
        for a in (-.345,.345):
            box(p,"belt rail",(a,.049,0),(.036,.065,.73),"gold")
    elif kind=="crate":
        for j in range(4):
            box(p,"slatted base",(-.255+j*.17,.025,0),(.15,.05,.69),"crate_wood")
        for side in (-1,1):
            box(p,"crate end",(0,.087,side*.342),(.74,.15,.033),"deck")
            box(p,"crate rail",(side*.35,.095,0),(.036,.108,.67),"deck_amber")
        for j,(a,c) in enumerate([(-.17,-.13),(.17,-.13),(-.17,.115),(.17,.115)]):
            food(p,spec["crateIngredient"],(a,.052+j%2*.014,c))
    elif kind=="sink":
        box(p,"sink bowl",(0,.006,.036),(.62,.014,.51),"iron")
        box(p,"water surface",(0,.017,.036),(.54,.012,.414),"water")
        for side in (-1,1):
            box(p,"rolled metal lip",(side*.304,.028,.036),(.035,.036,.51),"steel")
            box(p,"rolled metal lip",(0,.027,.036+side*.24),(.62,.036,.035),"steel")
        rod(p,"tap riser",(0,.015,-.32),(0,.295,-.32),.027,"steel")
        rod(p,"tap neck",(0,.295,-.32),(0,.295,-.1),.027,"steel")
        rod(p,"tap spout",(0,.295,-.1),(0,.228,-.1),.028,"steel")
    elif kind=="stove_pot":
        disc(p,"iron hob",(0,.035,0),(.58,.07,.58),"iron")
        lathe(p,"stockpot",(0,.066,0),[(0,0),(.18,0),(.205,.031),(.216,.207),(.225,.218),(.2,.218),(.183,.045),(0,.045)],"steel")
        disc(p,"stock",(0,.256,0),(.392,.012,.392),"linen")
        for a in (-.243,.243):
            box(p,"pot ear",(a,.21,0),(.105,.046,.119),"iron")
        for a in (-.17,.17):
            oval(p,"heat knob",(a,-.096,.424),(.095,.083,.042),"copper")
    elif kind=="trash":
        box(p,"bin lip",(0,.036,0),(.68,.07,.59),"steel")
        box(p,"bin opening",(0,.075,0),(.55,.012,.44),"ink")
        box(p,"hinged flap",(0,.083,-.128),(.53,.015,.14),"iron")
    else:
        raise KeyError(kind)
    # W places the mount at floor level; all authored dimensions above are relative to the worktop.
    for child in p.children:
        child.location.z+=top
    return p


def envelope(p):
    # A compact cutaway envelope leaves the work surfaces visible from the game camera.
    profile=[(.20,1.78),(.27,1.92),(.49,2.16),(.70,2.43),(.78,2.72),
             (.73,2.96),(.56,3.18),(.31,3.33),(.055,3.39)]
    for i in range(12):
        verts,faces=[],[]
        for r,h in profile:
            for j in range(4):
                angle=math.tau*(i+j/3)/12
                bulge=r*(1+.035*math.sin(math.pi*j/3))
                verts.append(xyz((bulge*math.cos(angle),h,bulge*math.sin(angle))))
        for row in range(len(profile)-1):
            for col in range(3):
                n=row*4+col
                faces.append((n,n+4,n+5,n+1))
        mesh=bpy.data.meshes.new("stitched balloon gore")
        mesh.from_pydata(verts,[],faces)
        mesh.update()
        for poly in mesh.polygons:
            poly.use_smooth=True
        mesh.materials.append(material(("enamel","linen","lantern","linen")[i%4]))
        node("stitched balloon gore",mesh,parent=p)
    disc(p,"crown cap",(0,3.38,0),(.13,.045,.13),"gold")
    lathe(p,"mouth binding",(0,1.76,0),[(.17,0),(.214,0),(.228,.065),(.19,.068),(.17,0)],"copper")


def balloon(p):
    box(p,"gondola keel",(0,-.33,-.09),(7.35,.58,7.11),"mahogany")
    for j in range(16):
        x=(j-7.5)*.455
        split=-1.45+(j%4)*.86
        for a,b in [(-3.65,split),(split,3.47)]:
            box(p,"deck planks",(x,-.038,(a+b)/2),(.448,.076,b-a-.014),
                ["deck","deck_gold","deck","deck_amber","deck"][j%5])
    for i in (-1,1):
        for h in (-.38,-.13):
            box(p,"reinforced rim",(i*3.68,h,-.09),(.085,.083,7.19),"copper")
            box(p,"reinforced rim",(0,h,-.09+i*3.57),(7.39,.083,.085),"copper")
        for j in range(-3,4):
            box(p,"hull ribs",(j,-.32,-.09+i*3.57),(.12,.57,.114),"deck_amber")
    for x in (-3.56,3.56):
        for z in (-3.51,3.28):
            top=1.35 if z<0 else .73
            disc(p,"mooring bollard",(x,top*.5,z),(.16,top,.16),"mahogany")
            for h in (.22,top-.07):
                disc(p,"brass collar",(x,h,z),(.187,.07,.187),"gold")
            oval(p,"post cap",(x,top,z),(.204,.13,.204),"gold")
            rod(p,"load tape",(x,top,z),(.18*x,2.53,.12*z),.017,"rope")
            if z<0:
                # NW/NE storm fire consumes the corner lashing at the contracted height.
                end=(math.copysign(3.2,x),.88,-3.2)
                rod(p,"corner knee",(x,.53,z),end,.062,"mahogany")
                oval(p,"rope lashing",end,(.17,.13,.16),"rope")
        for a,b,ha,hb in [(-3.5,-.1,.72,.29),(-.1,3.28,.29,.57)]:
            rod(p,"lifeline",(x,ha,a),(x,hb,b),.031,"rope")
    for j in range(10):
        t=math.tau*j/10
        box(p,"inlaid compass",(math.cos(t)*.65,.005,math.sin(t)*.65),(.12,.009,.045),"mahogany",-t)
    lathe(p,"burner pedestal",(0,0,0),[(0,0),(.40,0),(.40,.09),(.29,.14),(.235,.34),(.29,.41),(.29,.48),(.20,.48),(0,.46)],"copper")
    for x,z in [(-.20,-.18),(.2,-.18),(-.20,.18),(.20,.18)]:
        rod(p,"burner cage",(x,.43,z),(x*1.18,.82,z*1.18),.028,"gold")
    lathe(p,"burner crown",(0,.73,0),[(0,0),(.19,0),(.285,.072),(.27,.115),(.22,.115),(.17,.034),(0,.034)],"iron")
    envelope(p)
    # Scalloped striped canopy over the aft rail, clear of the playfield.
    for x in (-1.97,1.97):
        rod(p,"awning stanchion",(x,0,-3.57),(x,1.62,-3.57),.051,"mahogany")
    for j in range(11):
        x=(j-5)*.365
        color="linen" if j%2==0 else "enamel"
        box(p,"canvas stripe",(x,1.66,-3.65),(.365,.065,.56),color)
        box(p,"awning valance",(x,1.565,-3.371),(.365,.17,.025),color)
        oval(p,"scallop",(x,1.493,-3.365),(.365,.145,.036),color)


def sign(p):
    curve=bpy.data.curves.new("neon lettering","FONT")
    curve.body="NEGI SUSHI"
    curve.align_x="CENTER"
    curve.align_y="CENTER"
    curve.size=.44
    curve.space_character=1.11
    curve.extrude=.009
    curve.bevel_depth=.004
    curve.resolution_u=3
    obj=node("neon lettering",curve,(0,1.67,-3.86),p)
    obj.rotation_euler.x=math.pi/2
    curve.materials.append(material("neon"))
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)


def restaurant(p):
    box(p,"tiled foundation",(0,-.16,-.22),(8.86,.29,7.85),"mortar")
    for row in range(10):
        for col in range(11):
            x=(col-5)*.8
            z=(row-4.5)*.78-.22
            color=["tile","tile_mist","tile","tile_slate"][(col+row*3)%4]
            box(p,"floor tile",(x,-.018,z),(.783,.033,.763),color)
    box(p,"shop front",(0,.74,-4.02),(8.76,1.5,.18),"ink")
    box(p,"transom",(0,1.50,-4.00),(8.84,.13,.24),"mahogany")
    for x in (-3.45,3.45):
        box(p,"shoji backing",(x,.85,-3.91),(1.64,1.06,.025),"linen")
        for j in range(6):
            box(p,"vertical muntin",(x-.76+j*.30,.85,-3.887),(.041,1.13,.032),"mahogany")
        for y in (.32,.74,1.19,1.39):
            box(p,"horizontal muntin",(x,y,-3.88),(1.65,.038,.033),"mahogany")
    box(p,"sign surround",(0,1.67,-3.99),(2.97,.62,.16),"copper")
    box(p,"lacquer sign",(0,1.67,-3.89),(2.87,.52,.041),"ink")
    shader=material("neon").node_tree.nodes.get("Principled BSDF")
    shader.inputs["Emission Color"].default_value=material("neon").diffuse_color
    shader.inputs["Emission Strength"].default_value=1.65
    sign(p)
    for x in (-2.12,2.12):
        rod(p,"lantern wire",(x,1.64,-3.74),(x,1.34,-3.74),.016,"iron")
        oval(p,"paper lantern",(x,1.14,-3.74),(.33,.42,.33),"lantern")
        for h in (.98,1.12,1.28):
            dia=.29 if h==1.12 else .24
            disc(p,"lantern hoop",(x,h,-3.74),(dia,.023,dia),"mahogany")
    for x in (-1.39,-.99,-.59,-.19,.21,.61,1.01,1.41):
        box(p,"noren cloth",(x,1.13,-3.83),(.38,.44,.035),"indigo")
        box(p,"woven hem",(x,.99,-3.806),(.35,.023,.012),"linen")
    for j,(x,z,a) in enumerate([(-3.46,.5,.57),(-3.18,.71,-.35),(-3.28,.13,.15),(-2.84,.39,-.86),(-3.57,-.12,1.02)]):
        box(p,"splintered spar",(x,.061+j*.009,z),(.16,.094,.69+j*.044),"mahogany" if j%2 else "deck_amber",a)
    for i in (-1,1):
        box(p,"perimeter sill",(i*4.38,.061,-.22),(.09,.14,7.85),"mahogany")
        box(p,"front corner brass",(i*4.32,.055,3.61),(.14,.18,.18),"gold")


def palette_material(finish):
    name="Story16 "+finish
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    bsdf=mat.node_tree.nodes.get("Principled BSDF")
    tint=mat.node_tree.nodes.new("ShaderNodeVertexColor")
    tint.layer_name="Palette"
    mat.node_tree.links.new(tint.outputs["Color"],bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value=.40 if finish=="hardware" else .70
    bsdf.inputs["Metallic"].default_value=.35 if finish=="hardware" else 0
    return mat


def batch_root(root):
    """Bake only children of this mount into local coordinates. The mount stays editable in the source."""
    children=list(root.children)
    if not children:
        return
    inv=root.matrix_world.inverted()
    groups={}
    for obj in children:
        mat=obj.data.materials[0]
        key="hardware" if mat.name in ("steel","iron","copper","gold") else "paint"
        if mat.name=="neon":
            key="neon"
        groups.setdefault(key,[]).append(obj)
    for key,objects in groups.items():
        verts,faces,tints,smooth=[],[],[],[]
        for obj in objects:
            offset=len(verts)
            transform=inv @ obj.matrix_world
            verts.extend(transform @ v.co for v in obj.data.vertices)
            tint=tuple(obj.data.materials[0].diffuse_color)
            tints.extend([tint]*len(obj.data.vertices))
            for poly in obj.data.polygons:
                faces.append(tuple(offset+i for i in poly.vertices))
                smooth.append(poly.use_smooth)
        mesh=bpy.data.meshes.new(root.name+" "+key)
        mesh.from_pydata(verts,[],faces)
        mesh.update()
        mesh.polygons.foreach_set("use_smooth", smooth)
        if key=="neon":
            mesh.materials.append(material("neon"))
        else:
            attr=mesh.color_attributes.new(name="Palette",type="BYTE_COLOR",domain="POINT")
            attr.data.foreach_set("color",[c for v in tints for c in v])
            mesh.materials.append(palette_material(key))
        node(mesh.name,mesh,parent=root)
        for obj in objects:
            bpy.data.objects.remove(obj,do_unlink=True)


def save(name, roots, library=False):
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(name+".blend")),compress=True)
    for root in roots:
        batch_root(root)
        if library:
            root.location=(0,0,0)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+".glb")),export_format="GLB",
        export_yup=True,export_animations=False,export_cameras=False,export_lights=False,
        export_extras=True)


def build_set(name, rows, build_decor, restaurant_stage):
    kit.scene()
    decor=node(name+"_scenery")
    build_decor(decor)
    roots=[decor]+[station(row,restaurant_stage) for row in rows]
    for hook in CONTRACT["astraM_fxHooks"]:
        if restaurant_stage==("sushi_restaurant_after_crash" in hook["stage"]):
            anchor=node(hook["fxHookId"],pos=hook["anchorPosition"])
            anchor["kind"]=hook["kind"]
    save(name,roots)


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    build_set("balloon",ASSETS["balloonStations"],balloon,False)
    build_set("restaurant",ASSETS["restaurantStations"],restaurant,True)
    kit.scene()
    props=[]
    for idx,name in enumerate(ASSETS["requiredNewPropRootIds"]):
        root=node(name,pos=((idx-3)*.64,0,0))
        food(root,name)
        props.append(root)
    save("props",props,library=True)


if __name__=="__main__":
    main()

