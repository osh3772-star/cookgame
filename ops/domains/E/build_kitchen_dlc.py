"""Blender B source for the standalone kitchen utility and DLC appliance library."""
import json
import math
import sys
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_story16 import box, disc, kit, lathe, node, oval, rod
from build_kitchen34 import batch_materials

OUT = kit.ROOT / "build/submissions/kitchen-dlc/1"
COLORS = {
    "powder_red": "#cf393c", "powder_shadow": "#8b2731", "manometer": "#ecdfb3",
    "pitcher_glass": "#9cd4d4", "cherry": "#944162", "ketchup": "#c9433d",
    "mustard": "#e7b543", "lime": "#79a751", "tangerine": "#ed8743",
    "firebrick": "#875745", "coal": "#3d3c41", "coal_face": "#514b4b",
    "hide": "#8d503a", "fold": "#633f36", "log_bark": "#80533c", "endgrain": "#d5ab73"
}


def bar_path(root, name, points, radius, color):
    for start, end in zip(points, points[1:]):
        rod(root, name, start, end, radius, color)


def base_cabinet(root, width=.85):
    box(root, "rubber plinth", (0,.045,0), (width-.10,.09,.64), "iron")
    box(root, "enamel cabinet", (0,.355,0), (width,.56,.72), "enamel")
    box(root, "worktop edge", (0,.659,0), (width+.04,.054,.76), "steel")
    box(root, "front inset", (0,.36,.365), (width-.10,.40,.018), "aqua")
    box(root, "drawer pull", (0,.53,.39), (.18,.026,.035), "iron")


def trash(root):
    lathe(root, "open tapered bin", (0,0,0),
          [(0,0),(.30,0),(.33,.035),(.373,.686),(.35,.69),(.307,.07),(0,.07)], "enamel")
    lathe(root, "liner rolled over lip", (0,0,0),
          [(.337,.61),(.354,.699),(.381,.701),(.383,.65),(.371,.632)], "iron")
    lathe(root, "rim", (0,0,0), [(.374,.665),(.389,.67),(.39,.696),(.38,.705),(.358,.70)], "steel")
    for i in range(12):
        a=i*math.tau/12
        rod(root, "pressed rib", (.321*math.cos(a),.10,.321*math.sin(a)),
            (.362*math.cos(a),.59,.362*math.sin(a)), .009, "aqua")
    for side in (-1,1):
        x=side*.362
        bar_path(root,"side grip",[(x,.53,-.08),(x+side*.037,.55,-.08),
                                 (x+side*.037,.55,.08),(x,.53,.08)],.017,"iron")
    box(root,"pedal",(0,.052,.36),(.22,.038,.16),"iron")
    for i in range(4):
        box(root,"pedal tread",((i-1.5)*.043,.073,.37),(.016,.008,.103),"steel")


def extinguisher(root):
    lathe(root,"pressure cylinder",(0,0,0),
          [(0,.012),(.102,.012),(.134,.045),(.14,.102),(.14,.388),
           (.135,.435),(.111,.471),(.062,.49),(.043,.494),(.043,.515),(0,.515)],"powder_red")
    lathe(root,"protective boot",(0,0,0),[(.10,0),(.14,.006),(.144,.045),(.135,.061),(.12,.05)],"powder_shadow")
    box(root,"instruction enamel",(0,.28,.138),(.109,.152,.011),"porcelain")
    for y,w in ((.31,.079),(.284,.065),(.258,.074)):
        box(root,"instruction line",(0,y,.145),(w,.007,.005),"powder_shadow")
    disc(root,"brass valve",(0,.518,0),(.10,.062,.085),"gold")
    bar_path(root,"lifting handle",[(-.03,.525,0),(-.115,.534,0),(-.142,.557,0),(-.04,.557,0)],
             .014,"iron")
    rod(root,"squeeze lever",(-.148,.588,0),(.041,.548,0),.014,"powder_red")
    rod(root,"gauge housing",(.042,.526,.018),(.042,.526,.057),.040,"steel")
    rod(root,"gauge dial",(.042,.526,.056),(.042,.526,.061),.031,"manometer")
    rod(root,"gauge needle",(.042,.526,.063),(.058,.539,.063),.003,"powder_shadow")
    bar_path(root,"flex hose",[(.049,.519,-.016),(.109,.492,-.044),(.146,.443,-.073),
                             (.154,.354,-.077),(.164,.331,-.038),(.164,.353,.007)],.014,"ink")
    rod(root,"nozzle collar",(.164,.353,.007),(.164,.353,.055),.025,"steel")
    rod(root,"nozzle horn",(.164,.353,.052),(.164,.353,.124),.033,"ink")
    rod(root,"nozzle outlet",(.164,.353,.124),(.164,.353,.128),.025,"coal")


def blender(root):
    base_cabinet(root,.77)
    box(root,"motor foot",(0,.704,0),(.42,.048,.37),"iron")
    lathe(root,"motor casing",(0,.724,0),[(0,0),(.20,0),(.212,.037),(.181,.18),(.15,.21),(0,.21)],"powder_red")
    disc(root,"drive collar",(0,.94,0),(.257,.045,.257),"iron")
    disc(root,"drive coupling",(0,.963,0),(.105,.021,.105),"steel")
    for i in range(3):
        oval(root,"speed key",((i-1)*.064,.805,.184),(.043,.032,.014),"linen" if i!=2 else "mustard")
    for side in (-1,1):
        for j in range(3):
            box(root,"motor vent",(side*.174,.785+j*.032,-.03),(.013,.01,.102),"iron")


def pitcher(root):
    lathe(root,"thick glass jar",(0,0,0),[(0,.02),(.116,.02),(.133,.070),(.173,.35),
          (.177,.373),(.166,.376),(.157,.355),(.117,.078),(0,.078)],"pitcher_glass")
    lathe(root,"pitcher collar",(0,0,0),[(0,0),(.13,0),(.137,.024),(.137,.062),(.122,.067)],"iron")
    lathe(root,"removable lid",(0,.37,0),[(0,0),(.175,0),(.183,.008),(.172,.028),(.064,.034),(0,.034)],"enamel")
    disc(root,"cap",(0,.417,0),(.104,.035,.104),"iron")
    for sign in (-1,1):
        rod(root,"steel blade",(0,.085,0),(sign*.094,.107,sign*.038),.010,"steel")
    bar_path(root,"jar handle",[(.153,.33,0),(.223,.335,0),(.25,.309,0),(.242,.145,0),(.132,.118,0)],.022,"aqua")
    for j in range(4):
        box(root,"fill graduation",(0,.14+.048*j,.14+.006*j),(.041 if j%2 else .063,.006,.009),"porcelain")


def grill(root):
    for x in (-.255,.255):
        for z in (-.206,.206):
            rod(root,"splayed leg",(x*1.27,.025,z*1.35),(x,.49,z),.038,"iron")
        rod(root,"leg brace",(x*1.16,.22,-.25),(x*1.16,.22,.25),.019,"steel")
    bowl=lathe(root,"fire bowl",(0,.385,0),[(0,0),(.17,0),(.315,.09),(.414,.238),
        (.415,.265),(.386,.265),(.34,.186),(.236,.105),(0,.08)],"firebrick")
    bowl.scale.y=.88
    for i in range(14):
        a=i*2.40
        r=.068+.195*((i%5)/5)
        oval(root,"charcoal",(r*math.cos(a),.548+(i%3)*.018,r*math.sin(a)*.82),
             (.117,.082,.093),"coal" if i%3 else "coal_face",a)
    for j in range(-4,5):
        x=j*.08
        length=.88*math.sqrt(.384**2-x*x)
        rod(root,"chrome grate",(x,.667,-length),(x,.667,length),.012,"steel")
    for z in (-.16,.16):
        rod(root,"cross rail",(-.337,.649,z),(.337,.649,z),.013,"iron")
    for side in (-1,1):
        bar_path(root,"lifting grip",[(side*.364,.60,-.082),(side*.461,.62,-.082),
                                    (side*.461,.62,.082),(side*.364,.60,.082)],.019,"iron")


SAUCES = [("ketchup","ketchup"),("mustard","mustard")]
SODAS = [("soda_red","ketchup"),("soda_yellow","mustard"),("soda_green","lime"),
         ("soda_orange","tangerine"),("soda_cherry","cherry")]


def sauce_dispenser(root):
    base_cabinet(root)
    box(root,"bottle cradle",(0,.715,-.026),(.65,.067,.34),"iron")
    for i,(_,color) in enumerate(SAUCES):
        x=(i-.5)*.319
        lathe(root,"condiment reservoir",(x,.746,-.060),
              [(0,0),(.106,0),(.12,.036),(.12,.287),(.091,.335),(.047,.354),(0,.354)],color)
        disc(root,"pump cap",(x,1.112,-.060),(.127,.038,.127),"linen")
        rod(root,"spring stem",(x,1.119,-.06),(x,1.205,-.06),.017,"steel")
        bar_path(root,"bent pump nozzle",[(x,1.204,-.09),(x,1.204,.125),(x,1.152,.125)],.020,color)
        box(root,"drip grate",(x,.699,.20),(.186,.020,.135),"steel")


def drink_dispenser(root):
    base_cabinet(root,1.04)
    box(root,"raised back",(0,.933,-.205),(.98,.525,.222),"iron")
    box(root,"dispenser canopy",(0,1.151,-.013),(1.06,.22,.49),"enamel")
    box(root,"front fascia",(0,1.151,.231),(1.023,.158,.031),"linen")
    box(root,"drain basin",(0,.704,.137),(.984,.054,.335),"iron")
    for j in range(14):
        rod(root,"drain slat",((j-6.5)*.062,.738,.020),((j-6.5)*.062,.738,.263),.009,"steel")
    for i,(_,color) in enumerate(SODAS):
        x=(i-2)*.19
        box(root,"flavour key",(x,1.153,.258),(.150,.117,.020),color)
        disc(root,"valve collar",(x,1.027,.117),(.116,.035,.116),"steel")
        disc(root,"tap outlet",(x,.994,.117),(.066,.044,.066),"ink")
        rod(root,"push paddle",(x,1.016,.056),(x,.899,.087),.013,"steel")
        box(root,"valve paddle",(x,.893,.093),(.070,.035,.027),color)


def bellows(root):
    # Layered pear-shaped cheeks and gathered leather pleats taper toward the brass mouth.
    outline=[(0,-.224),(.080,-.201),(.122,-.133),(.131,-.034),(.112,.068),(.043,.18),
             (0,.222),(-.043,.18),(-.112,.068),(-.131,-.034),(-.122,-.133),(-.080,-.201)]
    def cheek(name, height, thickness, scale, color):
        ring=[(x*scale,z*scale) for x,z in outline]
        verts=[kit.xyz((x,y,z)) for y in (height,height+thickness) for x,z in ring]
        count=len(ring)
        faces=[tuple(range(count)),tuple(reversed(range(count,2*count)))]
        for j in range(count):
            k=(j+1)%count
            faces.append((j,j+count,k+count,k))
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(verts,[],faces)
        mesh.materials.append(kit.material(color))
        node(name,mesh,parent=root)
    cheek("lower paddle",0,.025,1.0,"deck")
    for j in range(5):
        cheek("leather fold",.025+j*.018,.018,1.00 if j%2 else .89,"fold" if j%2 else "hide")
    cheek("upper paddle",.115,.022,.99,"deck_gold")
    for y in (.014,.127):
        box(root,"paddle handle",(0,y,-.247),(.064,.026,.123),"mahogany")
    rod(root,"brass spout",(0,.07,.16),(0,.07,.30),.027,"gold")
    rod(root,"spout rim",(0,.07,.286),(0,.07,.307),.031,"copper")
    for x in (-.079,.079):
        for z in (-.12,.035):
            disc(root,"copper rivet",(x,.14,z),(.020,.009,.020),"copper")


def pail(root, coal):
    base="iron" if coal else "deck_amber"
    lathe(root,"tapered pail",(0,0,0),[(0,0),(.139,0),(.149,.023),(.19,.26),(.185,.28),
          (.169,.28),(.132,.037),(0,.037)],base)
    for y,r in ((.048,.152),(.237,.186)):
        lathe(root,"bound hoop",(0,y,0),[(r-.004,0),(r+.004,.003),(r+.004,.021),(r-.005,.02)],"steel")
    points=[(.185*math.cos(i*math.pi/10),.22+.209*math.sin(i*math.pi/10),0) for i in range(11)]
    bar_path(root,"wire bail",points,.010,"steel")
    rod(root,"grip sleeve",(-.047,.418,0),(.047,.418,0),.019,"mahogany")
    if coal:
        for j in range(10):
            t=j*2.39996
            r=.116*math.sqrt(j/10)
            oval(root,"coal lump",(r*math.cos(t),.258+(j%3)*.021,r*math.sin(t)),
                 (.096,.084,.082),"coal" if j%2 else "coal_face",t)
    else:
        for j in range(12):
            a=j*math.tau/12
            rod(root,"stave joint",(.151*math.cos(a),.060,.151*math.sin(a)),
                (.183*math.cos(a),.225,.183*math.sin(a)),.003,"mahogany")


def wood(root):
    rod(root,"rough bark",(0,.083,-.185),(0,.083,.183),.082,"log_bark")
    for sign in (-1,1):
        for r,h,color in ((.074,.003,"endgrain"),(.049,.005,"deck_amber"),(.034,.007,"endgrain"),(.012,.009,"deck_amber")):
            rod(root,"growth ring",(0,.083,sign*.184),(0,.083,sign*(.184+h)),r,color)
    for i in range(8):
        t=i*math.tau/8
        x,y=.079*math.cos(t),.083+.079*math.sin(t)
        rod(root,"bark ridge",(x,y,-.16),(x,y,.15),.006,"mahogany")
    rod(root,"branch knot",(.035,.125,-.035),(.10,.169,-.015),.025,"log_bark")


def frame(pos):
    return {"position":list(pos),"quaternion":[0,0,0,1]}


def main():
    kit.scene()
    kit.colors.update(COLORS)
    for key,rough,metal in (("steel",.31,.80),("iron",.52,.42),("copper",.36,.68),("gold",.37,.63),
                            ("powder_red",.31,.18),("enamel",.42,.10),("pitcher_glass",.16,.02)):
        bsdf=kit.material(key).node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Roughness"].default_value=rough
        bsdf.inputs["Metallic"].default_value=metal
        if key=="pitcher_glass":
            bsdf.inputs["Alpha"].default_value=.42

    stations=[
        ("trash_bin",trash,(0,.695,0),{}),
        ("blender",blender,(0,.972,0),{"pitcher_dock":(0,.972,0)}),
        ("grill",grill,(0,.679,0),{"fuel_bed":(0,.546,0)}),
        ("sauce_dispenser",sauce_dispenser,(0,.72,.20),
         {name:((i-.5)*.319,1.132,.125) for i,(name,_) in enumerate(SAUCES)}),
        ("drink_dispenser",drink_dispenser,(0,.749,.117),
         {name:((i-2)*.19,.972,.117) for i,(name,_) in enumerate(SODAS)})]
    hand,carry="hand_r_socket","carry_socket"
    props=[
        ("fire_extinguisher",extinguisher,"tool",hand,{hand:(-.087,.55,0),carry:(0,.262,0)},
         {"nozzle":(.164,.353,.128)}),
        ("blender_pitcher",pitcher,"vessel",carry,{carry:(.24,.225,0)},{}),
        ("bellows",bellows,"tool",hand,{hand:(0,.125,-.249)},{"nozzle":(0,.07,.307)}),
        ("fuel_bucket",lambda p:pail(p,False),"vessel",carry,{carry:(0,.418,0)},{}),
        ("wood_log",wood,"fuel",carry,{carry:(0,.085,0)},{}),
        ("coal_bucket",lambda p:pail(p,True),"vessel",carry,{carry:(0,.418,0)},{}),
    ]
    assets={}
    roots=[]
    for i,(key,model,work,points) in enumerate(stations):
        name="anchor_station_"+key
        root=node(name,pos=((i-2)*1.24,0,-.75))
        model(root)
        roots.append((key,root))
        assets[key]={"kind":"station","root":name,"restAnchor":frame((0,0,0)),"workPoint":work,"points":points}
    for i,(key,model,kind,socket,grips,points) in enumerate(props):
        root=node(key,pos=((i-2.5)*.71,0,.47))
        model(root)
        roots.append((key,root))
        assets[key]={"root":key,"kind":kind,"category":kind,"propId":key,"defaultSocket":socket,
                     "gripAnchor":frame(grips[socket]),"gripAnchors":{s:frame(v) for s,v in grips.items()},
                     "restAnchor":frame((0,0,0)),"points":points}
    bpy.context.view_layer.update()
    for key,root in roots:
        batch_materials(root)
        entry=assets[key]
        points=dict(entry["points"])
        if "workPoint" in entry:
            points["workPoint"]=entry["workPoint"]
        for socket,anchor in entry.get("gripAnchors",{}).items():
            points["grip_"+socket]=anchor["position"]
        points["restAnchor"]=entry["restAnchor"]["position"]
        for tag,pos in points.items():
            node(key+"_"+tag,pos=pos,parent=root)
    OUT.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/"appliances.glb"),export_format="GLB",export_yup=True,
                              export_animations=False,export_cameras=False,export_lights=False)
    manifest={"release":"kitchen-dlc-v1","specVersion":"1.0.0","glb":"appliances.glb",
              "coordinates":"glTF +Y up, +Z front; anchors are asset-root local, in metres.",
              "equipment":assets}
    (OUT/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")


if __name__=="__main__":
    main()
