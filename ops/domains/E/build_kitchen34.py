"""Blender B. Build the expansion as independent root-local GLB libraries."""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_story16 as art
from build_story16 import box, disc, lathe, node, oval, rod

OUT = art.kit.ROOT / "build/submissions/kitchen34/1"
art.kit.colors.update({
    "flamingo":"#f38f78", "salmon":"#f4a48b", "ocean":"#43889a", "deep":"#223b4a",
    "butter":"#f5d175", "orange":"#da783b", "beef_red":"#aa4950", "pink":"#e9ac9d",
    "cream":"#eee0bd", "bean":"#684537", "cocoa":"#56372d", "caramel":"#ac6a3b",
    "char":"#382f30", "soot":"#55423b", "heat":"#e8aa43", "stripe":"#d15246",
    "pea":"#637c4b", "jade":"#457f75", "rim":"#c4d5d1",
})


def appliance(p, kind):
    box(p,"raised foot",(0,.046,0),(.82,.092,.76),"iron")
    box(p,"enamel body",(0,.42,0),(.90,.68,.84),"enamel")
    box(p,"brushed rim",(0,.77,0),(.96,.06,.90),"steel")
    box(p,"front control strip",(0,.684,.431),(.75,.10,.032),"ink")
    for x in (-.29,.29):
        oval(p,"control dial",(x,.685,.459),(.068,.067,.035),"gold")
    if kind=="oven":
        box(p,"steel door frame",(0,.37,.443),(.75,.44,.042),"steel")
        box(p,"oven window",(0,.37,.471),(.63,.325,.022),"deep")
        for h in (.31,.40):
            box(p,"baking rack",(0,h,.485),(.55,.012,.012),"mortar")
        rod(p,"bar handle",(-.29,.62,.515),(.29,.62,.515),.029,"iron")
        for x in (-.28,.28):
            rod(p,"handle bracket",(x,.62,.435),(x,.62,.51),.022,"steel")
        for i in range(6):
            box(p,"upper vents",(-.245+i*.098,.805,-.20),(.056,.012,.14),"iron")
    elif kind=="fryer":
        box(p,"oil well",(0,.807,-.04),(.65,.018,.61),"iron")
        box(p,"amber oil",(0,.819,-.04),(.54,.011,.49),"caramel")
        for x in (-.323,.323):
            box(p,"raised lip",(x,.846,-.04),(.035,.068,.63),"steel")
        box(p,"thermostat",(0,.932,-.368),(.82,.25,.105),"ink")
        box(p,"temperature scale",(-.13,.944,-.308),(.35,.077,.009),"butter")
    elif kind=="stand_mixer":
        box(p,"mixer base",(0,.83,0),(.65,.06,.63),"linen")
        box(p,"motor pillar",(0,1.10,-.248),(.37,.55,.21),"stripe")
        oval(p,"motor housing",(0,1.39,-.018),(.48,.28,.71),"stripe")
        box(p,"chrome band",(0,1.37,.10),(.453,.032,.30),"steel")
        rod(p,"drive shaft",(0,1.35,.12),(0,1.20,.12),.025,"iron")
        for i in range(6):
            t=i*math.tau/6
            pt=(.09*math.cos(t),1.117,.12+.09*math.sin(t))
            rod(p,"whisk upper",(0,1.20,.12),pt,.009,"steel")
            rod(p,"whisk lower",pt,(0,1.043,.12),.009,"steel")
    elif kind=="steamer":
        lathe(p,"steam boiler",(0,.80,0),[(0,0),(.29,0),(.322,.04),(.32,.13),(.27,.13),(.26,.075),(0,.075)],"steel")
        for i in range(9):
            t=i*math.tau/9
            disc(p,"perforation",(.198*math.cos(t),.881,.198*math.sin(t)),(.05,.009,.05),"iron")


def vessel(p, kind):
    if kind=="plate":
        lathe(p,"stoneware", (0,0,0),art.PLATE,"porcelain")
    elif kind=="bowl":
        lathe(p,"soup bowl",(0,0,0),[(0,0),(.095,0),(.16,.06),(.20,.149),
              (.199,.16),(.18,.16),(.143,.081),(.081,.028),(0,.028)],"porcelain")
    elif kind=="pot":
        lathe(p,"stock pot",(0,0,0),[(0,0),(.17,0),(.201,.022),(.21,.232),(.218,.248),
              (.192,.248),(.174,.035),(0,.035)],"steel")
        for side in (-1,1):
            box(p,"side handle",(side*.24,.19,0),(.10,.046,.119),"iron")
    elif kind=="pan":
        lathe(p,"skillet",(0,0,0),[(0,0),(.17,0),(.225,.06),(.23,.09),(.21,.09),(.163,.019),(0,.019)],"iron")
        rod(p,"pan tang",(.176,.053,0),(.405,.095,0),.028,"steel")
        rod(p,"insulated grip",(.332,.086,0),(.532,.123,0),.038,"mahogany")
    elif kind=="fry_basket":
        box(p,"mesh base",(0,.012,0),(.40,.024,.33),"iron")
        for y in (.035,.095,.155):
            for side in (-1,1):
                rod(p,"basket wire",(-.2,y,.16*side),(.2,y,.16*side),.009,"steel")
                rod(p,"basket wire",(.2*side,y,-.16),(.2*side,y,.16),.009,"steel")
        for side in (-1,1):
            for j in range(5):
                x=-.19+j*.095
                rod(p,"wire rib",(x,.019,side*.16),(x,.16,side*.16),.007,"steel")
            for j in range(4):
                z=-.15+j*.10
                rod(p,"wire rib",(side*.2,.019,z),(side*.2,.16,z),.007,"steel")
        rod(p,"shaft",(0,.11,.15),(0,.22,.37),.018,"steel")
        rod(p,"grip",(0,.22,.36),(0,.245,.51),.030,"iron")
    elif kind=="mixing_bowl":
        lathe(p,"spun bowl",(0,0,0),[(0,0),(.11,0),(.145,.025),(.208,.105),(.25,.23),
              (.252,.25),(.231,.25),(.204,.144),(.13,.045),(0,.034)],"steel")
        lathe(p,"rubber foot",(0,0,0),[(.095,0),(.128,0),(.13,.018),(.109,.022),(.095,0)],"iron")
    elif kind=="bamboo_steamer":
        lathe(p,"bamboo hoop",(0,0,0),[(.223,0),(.252,0),(.252,.151),(.230,.154),(.223,0)],"deck_gold")
        for y in (.035,.124):
            lathe(p,"bound rim",(0,y,0),[(.249,0),(.257,0),(.257,.019),(.25,.019)],"deck_amber")
        for i in range(-3,4):
            x=i*.057
            box(p,"bamboo slat",(x,.023,0),(.049,.025,2*math.sqrt(.232**2-x**2)),"deck")
    elif kind in ("mug","cup"):
        h,r=(.24,.115) if kind=="mug" else (.155,.105)
        lathe(p,"glazed cup",(0,0,0),[(0,0),(.068,0),(r*.88,.025),(r,h),(.89*r,h),
              (.72*r,.032),(0,.032)],"porcelain" if kind=="mug" else "aqua")
        if kind=="mug":
            points=[(.092,.20,0),(.164,.21,0),(.181,.16,0),(.17,.095,0),(.098,.074,0)]
            for a,b in zip(points,points[1:]): rod(p,"loop handle",a,b,.021,"porcelain")
        else:
            disc(p,"saucer",(0,.009,0),(.29,.018,.29),"enamel")
    elif kind=="platter":
        root=lathe(p,"oval stoneware",(0,0,0),[(0,0),(.16,0),(.264,.036),(.272,.055),(.246,.056),(.162,.025),(0,.025)],"porcelain")
        root.scale.x=1.52
    elif kind=="combo_tray":
        box(p,"lacquered tray",(0,.018,0),(.58,.036,.41),"mahogany")
        for side in (-1,1):
            box(p,"lip",(side*.28,.043,0),(.021,.052,.41),"copper")
            box(p,"lip",(0,.043,side*.196),(.56,.052,.018),"copper")
        box(p,"drink divider",(.125,.041,0),(.018,.046,.36),"copper")


# Ingredient-specific silhouettes and palette. Eligible processes are owned by W's recipe catalog.
INGREDIENTS={
 "fish":("ocean","salmon"), "shrimp":("flamingo","salmon"), "rice":("rice","rice"),
 "nori":("weed","weed"), "lettuce":("lettuce_whole","lettuce_chopped_inner"),
 "tomato":("tomato_whole","tomato_chopped_flesh"), "cucumber":("peel","flesh"),
 "pasta":("butter","cream"), "beef":("beef_red","beef_red"), "chicken":("pink","pink"),
 "mushroom":("mushroom_cap","mushroom_stem_slice"), "potato":("bag","butter"),
 "burger_bun":("deck","deck_gold"), "cheese":("butter","butter"), "tortilla":("linen","linen"),
 "pizza_dough":("cream","cream"), "pepperoni":("stripe","stripe"), "flour":("linen","rice"),
 "egg":("porcelain","butter"), "chocolate":("cocoa","bean"), "honey":("gold","butter"),
 "carrot":("orange","orange")}


def whole(p, kind):
    col=INGREDIENTS[kind][0]
    if kind in ("rice","nori","cucumber","lettuce","tomato"):
        art.food(p,{"rice":"rice_raw","nori":"nori"}.get(kind,kind+"_whole"))
    elif kind=="mushroom":
        art.ingredient(p,kind)
    elif kind=="fish":
        oval(p,"fish body",(0,.095,0),(.39,.19,.15),col)
        for s in (-1,1):
            oval(p,"tail lobe",(-.196,.092,s*.047),(.155,.065,.074),col,s*.58)
            oval(p,"eye",(.125,.123,s*.057),(.035,.041,.016),"ink")
        oval(p,"dorsal fin",(-.023,.171,0),(.113,.074,.023),"deep")
    elif kind=="shrimp":
        for i in range(7):
            t=i*.42; r=.12
            d=.083-.006*i
            oval(p,"shell segment",(r*math.cos(t),d/2,r*math.sin(t)),(d*1.4,d,d),col,-t)
        for s in (-1,1):
            oval(p,"tail fan",(-.128,.026,.063+s*.023),(.086,.041,.059),"stripe",s*.58)
    elif kind in ("potato","beef","chicken","pizza_dough","egg","burger_bun"):
        dims={"potato":(.29,.17,.20),"beef":(.33,.14,.215),"chicken":(.33,.135,.17),
              "pizza_dough":(.30,.15,.26),"egg":(.15,.196,.15),"burger_bun":(.32,.167,.32)}[kind]
        oval(p,kind,(0,dims[1]/2,0),dims,col)
        if kind=="chicken":
            rod(p,"bone",(.13,.065,0),(.218,.065,0),.023,"porcelain")
            oval(p,"bone end",(.22,.068,0),(.045,.057,.064),"porcelain")
        elif kind=="beef":
            oval(p,"marbling",(.012,.131,0),(.174,.012,.032),"pink",.32)
        elif kind in ("burger_bun","potato"):
            for j in range(7):
                t=j*2.4; r=.03+.04*(j%2)
                oval(p,"sesame" if kind=="burger_bun" else "eye",(r*math.cos(t),dims[1]-.015,r*math.sin(t)),(.027,.013,.012),"cream" if kind=="burger_bun" else "mahogany",t)
    elif kind=="pasta":
        for j in range(7):
            box(p,"dry spaghetti",((j-3)*.016,.015+(j%2)*.012,0),(.017,.025,.35),"butter",.022*(j-3))
        box(p,"paper band",(0,.038,0),(.143,.035,.07),"stripe")
    elif kind=="tortilla":
        disc(p,"flatbread",(0,.012,0),(.38,.024,.38),col)
        for j in range(6):
            t=j*2.4; r=.047+j*.015
            oval(p,"griddle fleck",(r*math.cos(t),.026,r*math.sin(t)),(.047,.005,.024),"deck",t)
    elif kind=="cheese":
        box(p,"cheddar",(0,.072,0),(.26,.144,.17),col)
        for x in (-.068,.052): oval(p,"rind eye",(x,.072,.086),(.046,.044,.008),"orange")
    elif kind=="pepperoni":
        rod(p,"cured sausage",(-.15,.069,0),(.15,.069,0),.068,col)
        oval(p,"cut face",(.152,.069,0),(.01,.118,.115),"flamingo")
    elif kind=="flour":
        box(p,"paper bag",(0,.123,0),(.225,.246,.137),col)
        box(p,"folded seam",(0,.253,0),(.21,.028,.038),"deck")
        box(p,"wheat label",(0,.13,.073),(.16,.089,.008),"enamel")
    elif kind=="chocolate":
        for j in range(6):
            box(p,"tablet square",((j%3-1)*.089,.035,(j//3-.5)*.086),(.087,.07,.084),col)
    elif kind=="honey":
        for i in range(7):
            t=i*math.tau/6
            x,z=(0,0) if i==6 else (.076*math.cos(t),.076*math.sin(t))
            disc(p,"comb cell",(x,.044,z),(.091,.088,.084),col)
            disc(p,"amber center",(x,.09,z),(.056,.008,.054),"caramel")
    elif kind=="carrot":
        for i in range(5):
            d=.115-i*.019
            oval(p,"taper",(-.12+i*.057,.058,0),(.12,d,d),col)
        for s in (-1,1):
            oval(p,"carrot greens",(-.183,.073,.024*s),(.115,.048,.041),"pea",s*.42)


def portions(p, kind, state):
    col=INGREDIENTS[kind][1]
    if kind=="cucumber" and state=="prepared":
        art.food(p,"cucumber_chopped")
        return
    if state=="ruined":
        col="char"
    elif state=="warning":
        col="caramel"
    elif state=="cooking" and kind in ("beef","chicken","fish","shrimp","potato","pepperoni"):
        col="deck_gold" if kind in ("chicken","potato") else "salmon" if kind in ("shrimp","fish") else "bean"
    if kind=="pizza_dough":
        disc(p,"rolled base",(0,.016,0),(.36,.032,.36),col)
    elif kind in ("fish","pepperoni","mushroom","carrot","tomato"):
        for i in range(3):
            x=(i-1)*.079
            piece=disc(p,"slices",(x,.026+i*.014,.032*(i%2)),(.17,.045,.13),col)
            piece.rotation_euler.z=i*.36
            oval(p,"cut marking",(x,.053+i*.014,.035*(i%2)),(.066,.008,.016),"soot" if state=="ruined" else "cream",-.48)
    elif kind in ("pasta","potato","cheese","lettuce"):
        for i in range(6):
            x=(i%3-1)*.066; z=(i//3-.5)*.102
            box(p,"cut strips",(x,.025+i%2*.021,z),(.041,.041,.135),col,.43*(i%3-1))
    else:
        for i in range(5):
            t=i*2.4
            oval(p,"portions",(.077*math.cos(t),.039+(i%2)*.014,.064*math.sin(t)),(.113,.076,.093),col,t)
    if state in ("cooking","warning","ruined"):
        for i in range(3):
            t=i*2.1
            color={"cooking":"linen","warning":"bean","ruined":"soot"}[state]
            oval(p,"surface fleck",(.076*math.cos(t),.083,.061*math.sin(t)),(.042,.012,.017),color,t)


def shader(name, color, roughness, metalness):
    art.kit.colors[name]=color
    mat=art.material(name)
    bsdf=mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value=roughness
    bsdf.inputs["Metallic"].default_value=metalness
    return mat


def assign(obj, mat):
    slot=obj.material_slots[0]
    slot.link="OBJECT"
    slot.material=mat


def style_ingredient(root, kind, state, look):
    main=shader(kind+"_"+state+"_body",look["colorHex"],look["roughness"],look["metalness"])
    # Preserve ingredient markings, package trims and grain colors. The body carries the D palette.
    special={"rice":"rice","cucumber":"peel","nori":"weed","lettuce":"lettuce_whole",
             "tomato":"tomato_whole","mushroom":"mushroom_cap"}
    primary=special.get(kind,INGREDIENTS[kind][0])
    objects=list(root.children)
    if state in ("whole","prepared") and any(o.material_slots[0].material.name==primary for o in objects):
        body=[o for o in objects if o.material_slots[0].material.name==primary]
    else:
        body=[o for o in objects if o.material_slots[0].material.name not in ("cream","soot","linen")]
    for obj in body or objects:
        assign(obj,main)
    # Bake the approved silhouette into raw GLB geometry; caller uses unit display scale.
    for obj in objects:
        scale=Vector((look["scale"][0],look["scale"][2],look["scale"][1]))
        obj.location=Vector(tuple(a*b for a,b in zip(obj.location,scale)))
        obj.scale=Vector(tuple(a*b for a,b in zip(obj.scale,scale)))


def batch_materials(root):
    verts,faces,indices,smooth=[],[],[],[]
    materials=[]
    inv=root.matrix_world.inverted()
    objects=list(root.children)
    for obj in objects:
        mat=obj.material_slots[0].material
        if mat not in materials:
            materials.append(mat)
        slot=materials.index(mat)
        start=len(verts)
        transform=inv @ obj.matrix_world
        verts.extend(transform @ v.co for v in obj.data.vertices)
        for face in obj.data.polygons:
            faces.append(tuple(start+i for i in face.vertices))
            indices.append(slot)
            smooth.append(face.use_smooth)
    mesh=bpy.data.meshes.new(root.name+"_surface")
    mesh.from_pydata(verts,[],faces)
    for mat in materials:
        mesh.materials.append(mat)
    mesh.polygons.foreach_set("material_index",indices)
    mesh.polygons.foreach_set("use_smooth",smooth)
    mesh.update()
    node(mesh.name,mesh,parent=root)
    for obj in objects:
        bpy.data.objects.remove(obj,do_unlink=True)


def save_library(name, roots, local):
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(name+".blend")),compress=True)
    for root in roots:
        batch_materials(root)
        if local:
            root.location=(0,0,0)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+".glb")),export_format="GLB",
        export_yup=True,export_animations=False,export_cameras=False,export_lights=False,export_extras=True)


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    art.kit.scene()
    gear={}
    inputs=json.loads((OUT/"presentation-inputs.json").read_text(encoding="utf-8"))
    stations={"crate":(-3,0,-2),"counter":(0,0,0),"chopping_board":(-1.2,0,-1.5),
              "hob":(1.2,0,-2),"pan_hob":(2.4,0,-2),"deep_fryer":(3.6,0,-2),
              "oven":(3.6,0,-.6),"stand_mixer":(3.6,0,.8),"steamer":(3.6,0,2.2),
              "serving":(0,0,-2.8),"return":(1.2,0,-2.8),"sink":(-1.2,0,-2.8)}
    vessels={"plate":(0,.80,0),"pot":(1.2,.86,-2),"pan":(2.4,.86,-2),
             "fry_basket":(3.6,.827,-2.04),"mixing_bowl":(3.6,.86,.92),
             "bamboo_steamer":(3.6,.93,2.2),"mug":(-.26,.80,.21),
             "cup":(.27,.80,-.2),"platter":(1.2,.86,-2.8),
             "combo_tray":(0,.90,-2.8),"bowl":(-.24,.80,-.23)}
    dock={"chopping_board":[0,.84,0],"serving":[0,.869,0],"return":[0,.84,0],
          "sink":[0,.82,.036],"hob":[0,.864,0],"pan_hob":[0,.864,0],
          "fryer":[0,.827,-.04],"stand_mixer":[0,.86,.12],"steamer":[0,.93,0],"oven":[0,.35,0]}
    grips={"pan":[.42,.095,0],"fry_basket":[0,.22,.41],"mug":[.16,.15,0],
           "cup":[0,.075,.055],"mixing_bowl":[0,.10,.185],"bamboo_steamer":[0,.08,.19],
           "platter":[0,.032,.185],"combo_tray":[0,.041,.17]}
    grips.update(plate=[0,.03,.17],pot=[.23,.19,0],bowl=[0,.085,.14])
    anchor=lambda point: {"position":point,"quaternion":[0,0,0,1]}
    basic={"crate":"crate","chopping_board":"chopping_board","serving":"service_pass",
           "return":"plate_return","sink":"sink"}
    roots=[]
    for key,pos in stations.items():
        name="anchor_station_"+key
        if key in basic:
            p=art.station({"stationId":name,"position":[pos[0],.8,pos[2]],"kind":basic[key],"crateIngredient":"lettuce_whole"},True)
        else:
            p=node(name,pos=pos)
            appliance(p,"fryer" if key=="deep_fryer" else key)
            if key in ("hob","pan_hob"):
                disc(p,"cast iron grate",(0,.832,0),(.60,.064,.60),"iron")
        point=dock.get("fryer" if key=="deep_fryer" else key,[0,.80,0])
        gear[key]={"root":name,"kind":"station","restAnchor":anchor([0,0,0]),"workPoint":point}
        roots.append(p)
    for key,pos in vessels.items():
        p=node(key,pos=pos)
        vessel(p,key)
        gear[key]={"root":key,"kind":"vessel","propId":key,"category":"vessel","defaultSocket":"carry_socket",
                   "restAnchor":anchor([0,0,0]),"gripAnchor":anchor(grips[key])}
        roots.append(p)
    assert set(inputs["stations"]+inputs["vessels"]) <= {p.name for p in roots}
    presets=art.kit.presets
    for root in roots:
        for obj in root.children:
            old=obj.material_slots[0].material.name
            slot={"steel":"mat_metal_brushed","porcelain":"mat_ceramic_plate","cutting_board_wood":"mat_wood_cutting_board"}.get(old)
            if root.name=="bamboo_steamer" and old=="deck_gold":
                slot="mat_wood_cutting_board"
            if root.name=="pan" and obj.name.startswith("skillet"):
                slot="mat_metal_brushed"
            if root.name=="cup" and old=="aqua":
                slot="mat_ceramic_plate"
            if slot:
                spec=presets[slot]
                assign(obj,shader(slot,spec["baseColor"],spec["roughness"],spec["metalness"]))
    save_library("equipment",roots,local=False)
    art.kit.scene()
    roots=[]; variants={}
    for i,kind in enumerate(INGREDIENTS):
        variants[kind]={}
        for j,state in enumerate(("whole","prepared","cooking","warning","ruined")):
            name=kind+"_"+state
            p=node(name,pos=(i*.49,0,j*.49))
            if state=="whole" or (state=="prepared" and not inputs["ingredients"][kind]["prepOperations"]):
                whole(p,kind)
            else:
                portions(p,kind,state)
            style_ingredient(p,kind,state,inputs["ingredients"][kind]["looks"][state])
            variants[kind][state]=name
            roots.append(p)
    save_library("ingredients",roots,local=True)
    manifest={"release":"kitchen34-em-prep-v1","specVersion":"1.0.0","status":"PREPARED",
        "coordinates":"glTF +Y up, metres; roots at base","equipment":gear,
        "aliases":{"fryer":"deep_fryer","coffee_mug":"mug","tray":"combo_tray"},
        "ingredients":variants,"statesDescribe":"Presentation only. W catalog selects permitted preparation and process operations."}
    (OUT/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")


if __name__=="__main__":
    main()

