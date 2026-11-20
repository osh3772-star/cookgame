"""Build the DLC ingredient mesh library with Blender B, using the W catalog order."""
import json
import math
import re
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_kitchen34 import batch_materials, shader
from build_story16 import box, disc, kit, lathe, node, oval, rod

OUT = kit.ROOT / "build/submissions/kitchen-dlc/1"
STATES = ("whole", "prepared", "cooking", "warning", "ruined")
# Skin, interior, identifying detail. Dimensions are in web units.
PALETTE = {
    "milk": ("#f8f5e7", "#a5cdcf", "#416979"),
    "cream": ("#ffeac2", "#fff6dd", "#d7b48e"),
    "marshmallow": ("#fff1e7", "#f5dad7", "#d3ac9b"),
    "mixed_fruit": ("#ad493e", "#e5c16c", "#765478"),
    "strawberry": ("#e63946", "#ffb0ab", "#f2dc8d"),
    "banana": ("#f2cd54", "#ffedb7", "#917844"),
    "watermelon": ("#458256", "#eb5b63", "#46373e"),
    "pineapple": ("#d6a64d", "#ffe17b", "#815c39"),
    "orange": ("#ed933d", "#ffd57b", "#fff2c5"),
    "peach": ("#ef9a7e", "#ffd899", "#b57951"),
    "grape": ("#785190", "#c7b4b3", "#675172"),
    "noodles": ("#f2d98d", "#ffeab0", "#b39862"),
    "bok_choy": ("#5da64f", "#dce4ad", "#9dc77d"),
    "graham_cracker": ("#c69562", "#e4bb81", "#8f653e"),
    "bacon": ("#bd5960", "#f5d2ae", "#9a4046"),
    "sausage": ("#b96548", "#d89878", "#8e4c3e"),
    "beans": ("#925844", "#d49a72", "#704534"),
    "blueberry": ("#3a4f9e", "#b9baca", "#333b6a"),
    "olive": ("#849355", "#b6b77c", "#795146"),
    "onion": ("#d8b4e2", "#f4e2ec", "#ab78ae"),
    "broccoli": ("#2b6e35", "#b9d48a", "#51864b"),
    "leek": ("#749461", "#dce7aa", "#a9c587"),
    "pork": ("#d48a82", "#edb3a5", "#f7d8b3"),
    "apple": ("#c64d45", "#f9dfaa", "#805342"),
    "blackberry": ("#423950", "#9e8291", "#584d66"),
    "cherry": ("#b53349", "#ea9090", "#87463e"),
    "hotdog_bun": ("#ce9357", "#f8d7a3", "#ae794c"),
    "raspberry": ("#c54963", "#ef9fa7", "#a33858"),
    "corn": ("#e9b441", "#f6d776", "#719451"),
    "ice": ("#a5d7e2", "#dcf2ee", "#81b4c6"),
    "vanilla": ("#614237", "#997653", "#392f2a"),
}


def catalog_ids():
    source = (kit.ROOT / "src/visual/kitchen/kitchen-catalog-data.ts").read_text(encoding="utf-8")
    section = source.split("export const DLC_31_INGREDIENTS", 1)[1].split("];", 1)[0]
    return re.findall(r"\bid:\s*['\"]([a-z_]+)['\"]", section)


def mix_color(color, other, factor):
    def rgb(value):
        return [int(value[i:i+2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(a+(b-a)*factor):02x}" for a,b in zip(rgb(color), rgb(other)))


def materials(kind, state):
    skin, inside, detail = PALETTE[kind]
    colors = [skin, inside, detail, "#648652"]
    roughness = {"whole": .53, "prepared": .57, "cooking": .36, "warning": .82, "ruined": .95}[state]
    if state == "cooking":
        colors = [mix_color(c, "#d99a4e", .33) for c in colors]
    elif state == "warning":
        colors = ["#cc5814", mix_color(inside, "#a76739", .73), "#754834", "#946237"]
    elif state == "ruined":
        colors = ["#241e1c", "#3f332e", "#5b4b46", "#352f2a"]
    names = []
    for role, color in zip(("body", "cut", "detail", "leaf"), colors):
        name = f"{kind}_{state}_{role}"
        mat = shader(name, color, roughness, .05 if state == "warning" else 0)
        if kind == "ice" and state in ("whole", "prepared"):
            bsdf = mat.node_tree.nodes.get("Principled BSDF")
            bsdf.inputs["Roughness"].default_value = .16
            bsdf.inputs["Alpha"].default_value = .72 if role == "body" else .86
        names.append(name)
    return names


def surface(root, name, coords, faces, color, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([kit.xyz(p) for p in coords], [], faces)
    mesh.materials.append(kit.material(color))
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    mesh.update()
    return node(name, mesh, parent=root)


def strand(root, name, points, radii, color, sides=7):
    """Capped varying-radius tube along a 3D centerline in glTF coordinates."""
    points = [Vector(p) for p in points]
    vertices, faces = [], []
    for i, center in enumerate(points):
        tangent = (points[min(i + 1, len(points)-1)] - points[max(i-1, 0)]).normalized()
        guide = Vector((0,1,0)) if abs(tangent.y) < .93 else Vector((0,0,1))
        axis = tangent.cross(guide).normalized()
        other = tangent.cross(axis)
        for j in range(sides):
            a = math.tau*j/sides
            vertices.append(center + radii[i]*(math.cos(a)*axis + math.sin(a)*other))
            if i:
                a0 = (i-1)*sides + j
                a1 = (i-1)*sides + (j+1)%sides
                faces.append((a0,a1,a1+sides,a0+sides))
    faces += [tuple(reversed(range(sides))), tuple(range(len(vertices)-sides,len(vertices)))]
    return surface(root, name, vertices, faces, color, True)


def wedge(root, name, center, inner, outer, height, angle, span, material):
    # Pie-sector prism with a concentric rind or ring when inner > 0.
    x,y,z = center
    count = 9
    coords, faces = [], []
    for i in range(count):
        a = angle + span*i/(count-1)
        c,s = math.cos(a),math.sin(a)
        coords.extend([(x+inner*c,y,z+inner*s),(x+outer*c,y,z+outer*s),
                       (x+outer*c,y+height,z+outer*s),(x+inner*c,y+height,z+inner*s)])
        if i:
            for j in range(4):
                n=(j+1)%4
                faces.append((4*(i-1)+j,4*(i-1)+n,4*i+n,4*i+j))
    faces.extend([(3,2,1,0),tuple(range((count-1)*4,count*4))])
    return surface(root, name, coords, faces, material)


def leaves(root, y, radius, color, count=5, height=.035):
    for i in range(count):
        a = i*math.tau/count
        p = oval(root, "pointed leaf", (radius*.47*math.cos(a), y+height*.4, radius*.47*math.sin(a)),
                 (radius*1.28,height,radius*.36), color, -a)
        p.rotation_euler.y = -.20


def fruit_portions(root, kind, colors):
    skin, flesh, detail, _ = colors
    for i, (x,z,angle) in enumerate(((-.06,-.05,-2.6),(.045,-.005,-.8),(.006,.056,.65))):
        center = (x,.010*i,z)
        width = 1.15 if kind == "watermelon" else 1.45
        wedge(root,"fruit cut face",center,.001,.10,.041,angle,width,flesh)
        wedge(root,"thin rind",center,.10,.108,.041,angle,width,skin)
        a = angle + width*.5
        if kind == "orange":
            for delta in (-.25, .25):
                t=a+delta
                rod(root,"citrus membrane",(x,.042+.01*i,z),
                    (x+.093*math.cos(t),.042+.01*i,z+.093*math.sin(t)),.0028,detail)
        else:
            oval(root,"seed or core",(x+.059*math.cos(a),.043+.01*i,z+.059*math.sin(a)),
                 (.014,.006,.009),detail,-a)


def orchard(root, kind, cut, colors):
    skin,flesh,detail,leaf = colors
    if cut:
        fruit_portions(root,kind,colors)
        return
    if kind == "pineapple":
        oval(root,"pineapple",(0,.129,0),(.213,.255,.203),skin)
        for level,count in ((.08,8),(.134,9),(.19,8)):
            r=.104*math.sqrt(1-((level-.129)/.128)**2)
            for i in range(count):
                a=i*math.tau/count+level*6
                oval(root,"eye",(r*math.cos(a),level,r*math.sin(a)),(.026,.020,.014),detail,-a)
        leaves(root,.234,.106,leaf,8,.106)
        leaves(root,.288,.069,leaf,5,.088)
    elif kind == "watermelon":
        oval(root,"watermelon",(0,.110,0),(.34,.22,.228),skin)
        for i in range(7):
            a=math.tau*i/7
            spine=[]
            for j in range(11):
                t=-1.30+j*.26
                b=a+.09*math.sin(t*4)
                spine.append((.169*math.sin(t),.110+.110*math.cos(t)*math.cos(b),
                              .114*math.cos(t)*math.sin(b)))
            strand(root,"rind stripe",spine,[.005]*11,leaf,5)
    elif kind == "orange":
        oval(root,"orange",(0,.108,0),(.23,.214,.222),skin)
        disc(root,"navel",(0,.215,0),(.033,.009,.032),detail)
        leaves(root,.211,.042,leaf,3,.014)
    else:
        peach = kind == "peach"
        for side in (-1,1):
            oval(root,"fruit cheek",(side*.039,.111,0),(.165,.209,.204),skin,side*.10)
        rod(root,"stem",(0,.198,0),(.013,.248,.005),.008,detail)
        oval(root,"leaf",(.041,.227,0),(.084,.013,.038),leaf,.32)
        if peach:
            oval(root,"blush",(.042,.121,.098),(.094,.068,.011),mix_material(skin,flesh))


def mix_material(a, b):
    name = a + "_blush"
    if name not in kit.colors:
        shader(name,mix_color(kit.colors[a],kit.colors[b],.36),.63,0)
    return name


def bananas(root, cut, colors):
    skin,flesh,detail,_ = colors
    if cut:
        for i in range(4):
            x=(i-1.5)*.063
            disc(root,"banana coin",(x,.022+.008*i,.035*math.sin(i)),(.099,.038,.092),flesh)
            for j in range(3):
                a=j*math.tau/3
                oval(root,"seed fleck",(x+.013*math.cos(a),.043+.008*i,.035*math.sin(i)+.013*math.sin(a)),
                     (.008,.004,.006),detail)
    else:
        pts=[(-.161,.104,0),(-.126,.064,0),(-.075,.042,0),(.004,.042,0),
             (.080,.067,0),(.136,.118,0),(.162,.167,0)]
        strand(root,"banana",pts,[.009,.027,.039,.045,.036,.022,.008],skin,9)
        rod(root,"cut stalk",pts[-1],(.166,.183,0),.009,detail)
        oval(root,"blossom tip",pts[0],(.019,.015,.014),detail)


def berries(root, kind, cut, colors):
    skin,flesh,detail,leaf = colors
    if kind == "strawberry":
        if cut:
            fruit_portions(root,kind,colors)
        else:
            lathe(root,"heart berry",(0,0,0),[(0,0),(.024,.012),(.073,.074),(.088,.127),(.081,.155),(.04,.176),(0,.17)],skin)
            for y,r,n in ((.060,.062,7),(.096,.080,9),(.137,.086,9)):
                for i in range(n):
                    a=math.tau*i/n+7*y
                    oval(root,"strawberry seed",(r*math.cos(a),y,r*math.sin(a)),(.010,.015,.009),detail)
            leaves(root,.169,.079,leaf)
        return
    if kind in ("blackberry","raspberry"):
        # Drupelets leave the characteristic hollow center of a raspberry visible from above.
        for level,(r,n) in enumerate(((.034,6),(.055,8),(.056,8),(.041,7))):
            if kind == "raspberry" and level == 3:
                r = .052
            for i in range(n):
                a=i*math.tau/n+level*.43
                x=r*math.cos(a)
                if cut:
                    x += -.035 if x < 0 else .035
                oval(root,"drupelet",(x,.026+level*.033,r*math.sin(a)),(.057,.052,.056),
                     skin if i%4 else detail)
        if kind=="blackberry":
            oval(root,"berry core",(0,.116,0),(.079,.040,.079),flesh)
        return
    if kind=="cherry":
        for i,x in enumerate((-.059,.061)):
            oval(root,"cherry",(x,.064,.021*i),(.132,.13,.125),skin)
            if cut:
                oval(root,"exposed cherry flesh",(x,.105,.047+.021*i),(.096,.038,.073),flesh)
                oval(root,"stone",(x,.119,.052+.021*i),(.039,.025,.031),detail)
            else:
                strand(root,"cherry stalk",[(x,.12,.02*i),(x*.83,.178,0),(.009,.24,-.007)],[.005,.004,.004],leaf)
        return
    count = 10 if kind=="grape" else 5
    for i in range(count):
        a=i*2.4
        r=.066*math.sqrt((i+.5)/count)
        x,z=r*math.cos(a),r*math.sin(a)
        h=.040 + (.034*(1-i/count) if kind=="grape" and not cut else .003*(i%3))
        oval(root,"berry",(x,h,z),(.082,.079,.080),skin)
        if cut:
            disc(root,"cut berry",(x,h+.023,z),(.070,.018,.069),flesh)
        elif kind=="blueberry":
            disc(root,"calyx ring",(x,h+.038,z),(.023,.005,.022),detail)
    if kind=="grape" and not cut:
        rod(root,"vine",(0,.094,0),(.056,.174,-.018),.006,leaf)


def dairy(root, kind, cut, colors):
    skin,flesh,detail,_ = colors
    if kind=="milk" and not cut:
        box(root,"paper carton",(0,.100,0),(.144,.196,.115),skin)
        for side in (-1,1):
            fold=box(root,"gable fold",(side*.039,.219,0),(.086,.012,.115),skin)
            fold.rotation_euler.y=side*.53
        box(root,"sealed spine",(0,.249,0),(.014,.024,.117),flesh)
        box(root,"printed stripe",(0,.082,.058),(.140,.050,.006),flesh)
        oval(root,"drop mark",(0,.127,.060),(.032,.046,.006),detail)
    elif kind=="milk":
        oval(root,"milk measure",(0,.030,0),(.222,.058,.177),skin)
        for i in range(4):
            oval(root,"foam",((i-1.5)*.039,.052,.018*math.cos(i)),(.040,.021,.035),flesh)
    elif kind=="cream":
        disc(root,"cream base",(0,.016,0),(.180,.030,.177),skin)
        pts=[]
        for j in range(29):
            u=j/28
            a=u*math.tau*2.3
            r=.065*(1-u)
            pts.append((r*math.cos(a)+.019*u**4,.040+.116*u,r*math.sin(a)))
        strand(root,"whipped cream",pts,[.035*(1-j/30) for j in range(29)],skin,8)
    else:
        for i,(x,z) in enumerate(((-.051,-.03),(.045,.033))):
            height=.063 if cut else .103
            lathe(root,"marshmallow",(x,0,z),[(0,0),(.049,0),(.057,.012),(.058,height-.012),
                  (.048,height),(0,height)],skin)
            disc(root,"soft face",(x,height,z),(.081,.005,.079),flesh)


def leafy(root, kind, cut, colors):
    skin,flesh,detail,leaf = colors
    if kind=="onion":
        if cut:
            for i in range(3):
                x,z=(i-1)*.060,.025*(i%2)
                for j in range(3):
                    r=.077-.020*j
                    lathe(root,"onion ring",(x,i*.015,z),[(r-.010,0),(r,0),(r,.019),(r-.010,.021),(r-.010,0)],
                          flesh if j%2 else skin)
        else:
            lathe(root,"onion",(0,0,0),[(0,0),(.052,.009),(.102,.055),(.113,.105),(.082,.160),
                  (.034,.190),(.010,.226),(0,.236)],skin)
            for i in range(4):
                a=i*math.tau/4
                rod(root,"dry tuft",(0,.205,0),(.023*math.cos(a),.244,.023*math.sin(a)),.004,detail)
    elif kind=="broccoli":
        centers=[(-.063,.068,-.043),(.067,.064,-.026),(.004,.071,.060)] if cut else [(0,.117,0)]
        for x,y,z in centers:
            s=.57 if cut else 1.
            rod(root,"stalk",(x,.012,z),(x,y,z),.037*s,flesh)
            for i in range(7):
                a=i*2.4
                r=.068*s*math.sqrt(i/7)
                dx,dz=r*math.cos(a),r*math.sin(a)
                rod(root,"branch",(x,y*.64,z),(x+dx,y+.017*s,z+dz),.013*s,flesh)
                oval(root,"floret",(x+dx,y+.033*s,z+dz),(.096*s,.081*s,.094*s),skin if i%3 else detail)
    elif kind=="leek" and cut:
        for i in range(5):
            x,z=(i%3-1)*.062,(i//3-.5)*.082
            for radius,mat in ((.041,skin),(.033,flesh),(.017,detail)):
                disc(root,"leek cross section",(x,.025+(.041-radius)*.28,z),(radius*2,.04,radius*2),mat)
    else:
        count=5 if kind=="bok_choy" else 3
        for i in range(count):
            a=(i-2)*.80
            x,z=.081*math.sin(a),.067*math.cos(a)
            y=.093 if cut else .154
            strand(root,"pale stalk",[(x*.20,.012,z*.14),(x*.59,y*.55,z*.48),(x,y,z)],
                   [.021,.025,.017],flesh,8)
            blade=oval(root,"leaf blade",(x*1.09,y+.038,z*1.2),
                       (.087 if kind=="bok_choy" else .046,.119,.034),skin,-a)
            blade.rotation_euler.y=-x*3
            rod(root,"leaf midrib",(x*.8,y-.015,z),(x*1.17,y+.078,z*1.23),.005,detail)


def cereal(root, kind, cut, colors):
    skin,flesh,detail,_ = colors
    if kind=="noodles":
        for i in range(7):
            pts=[]
            for j in range(19):
                a=j*math.tau/13+i*.49
                pts.append(((.086+i*.006)*math.cos(a),.011+.007*i+j*.001,.067*math.sin(a)+(i-3)*.010))
            strand(root,"noodle ribbon",pts,[.007]*len(pts),skin if i%3 else flesh,5)
    elif kind=="graham_cracker":
        for i in range(2 if cut else 1):
            w=.131 if cut else .235
            x=(i-.5)*.146 if cut else 0
            box(root,"baked biscuit",(x,.020,0),(w,.039,.146),skin)
            for a in (-1,0,1):
                for b in (-1,1):
                    disc(root,"docking pinhole",(x+a*w*.29,.040,b*.036),(.012,.004,.012),detail)
            box(root,"scored line",(x,.039,0),(w*.91,.003,.005),flesh)
    elif kind=="hotdog_bun":
        for side in (-1,1):
            x=side*(.073 if cut else .044)
            oval(root,"split roll",(x,.065,0),(.136,.127,.291),skin)
            oval(root,"bread crumb",(x-side*.041,.087,0),(.067,.083,.245),flesh)
    elif kind=="corn":
        if cut:
            for j in range(3):
                x=(j-1)*.083
                disc(root,"cob coin",(x,.036,0),(.106,.067,.104),flesh)
                for i in range(8):
                    a=i*math.tau/8
                    oval(root,"kernel",(x+.050*math.cos(a),.043,.050*math.sin(a)),(.030,.051,.028),skin)
        else:
            rod(root,"cob",(0,.061,-.121),(0,.061,.121),.048,flesh)
            for j in range(7):
                for i in range(8):
                    a=i*math.tau/8+j*.055
                    oval(root,"kernel",(.052*math.cos(a),.062+.052*math.sin(a),(j-3)*.037),
                         (.034,.034,.043),skin if (i+j)%5 else flesh)
            for side in (-1,1):
                oval(root,"corn husk",(side*.046,.041,-.038),(.046,.033,.25),detail,side*.16)


def meats(root, kind, cut, colors):
    skin,flesh,detail,_ = colors
    if kind=="bacon":
        for i in range(2):
            z=(i-.5)*.067
            coords=[]; faces=[]
            for j in range(11):
                x=(j-5)*(.020 if cut else .028)
                y=.022+.012*math.sin(j*1.15+i)
                coords.extend([(x,y-.016,z-.029),(x,y-.016,z+.029),(x,y,z+.029),(x,y,z-.029)])
                if j:
                    for k in range(4):
                        n=(k+1)%4
                        faces.append((4*(j-1)+k,4*j+k,4*j+n,4*(j-1)+n))
            faces.extend([(0,1,2,3),(43,42,41,40)])
            surface(root,"bacon rasher",coords,faces,skin)
            pts=[((j-5)*(.020 if cut else .028),.024+.012*math.sin(j*1.15+i),z+.011*math.sin(j*.6)) for j in range(11)]
            strand(root,"streak of fat",pts,[.007]*11,flesh,5)
    elif kind=="sausage" and not cut:
        pts=[((j-4)*.035,.052,.035*math.cos((j-4)*.41)) for j in range(9)]
        strand(root,"sausage casing",pts,[.007,.035,.047,.050,.051,.050,.047,.035,.007],skin,12)
        for x in (-.142,.142):
            oval(root,"twisted end",(x,.052,.001),(.020,.028,.025),detail)
    elif kind=="sausage":
        for j in range(4):
            x,z=(j-1.5)*.062,.02*(j%2)
            disc(root,"sausage coin",(x,.023,z),(.102,.044,.098),skin)
            disc(root,"cut filling",(x,.046,z),(.086,.005,.082),flesh)
    else:
        portions=3 if cut else 1
        for j in range(portions):
            x=(j-(portions-1)/2)*.082
            w=.101 if cut else .248
            oval(root,"pork loin",(x,.058,.018*(j%2)),(w,.116,.144),skin)
            oval(root,"fat cap",(x,.090,-.027),(w*.91,.059,.090),detail)
            oval(root,"marbling",(x,.103,.023),(w*.55,.015,.027),flesh,.29)


def small_goods(root, kind, cut, colors):
    skin,flesh,detail,_=colors
    if kind=="vanilla":
        for side in (-1,1):
            pts=[((i-4)*.035,.008+.003*abs(i-4),side*.018+.019*math.sin(i*.56)) for i in range(9)]
            strand(root,"split vanilla pod" if cut else "vanilla pod",pts,
                   [.004,.007,.009,.010,.011,.010,.009,.007,.004],skin,7)
            if cut:
                strand(root,"vanilla seeds",[(x,y+.008,z) for x,y,z in pts],[.0025]*9,detail,5)
    elif kind=="ice":
        for i in range(5 if cut else 3):
            a=i*2.4
            r=.052*math.sqrt(i)
            size=(.070 if cut else .092)-.004*(i%3)
            x,z=r*math.cos(a),r*math.sin(a)
            box(root,"ice cube",(x,size*.51,z),(size,size,size*.9),skin,a)
            oval(root,"trapped bubble",(x,size*.88,z),(.016,.014,.014),flesh)
    elif kind=="mixed_fruit":
        for i in range(8):
            a=i*2.4
            r=.089*math.sqrt(i/8)
            mat=(skin,flesh,detail)[i%3]
            pos=(r*math.cos(a),.034+.009*(i%2),r*math.sin(a))
            if cut:
                box(root,"candied fruit dice",pos,(.055,.051,.055),mat,a)
            else:
                oval(root,"fruit in mix",pos,(.083,.068,.076),mat)
    else:
        olive = kind=="olive"
        for i in range(4 if olive else 7):
            a=i*2.4
            r=.089*math.sqrt(i/7)
            x,z=r*math.cos(a),r*math.sin(a)
            if olive and cut:
                lathe(root,"olive ring",(x,.008*(i%2),z),[(.020,0),(.042,0),(.043,.025),(.020,.027),(.020,0)],skin)
            else:
                oval(root,"olive" if olive else "kidney bean",(x,.027,z),(.074,.052,.048),skin,-a)
                oval(root,"pit or hilum",(x+.018*math.cos(a),.047,z+.010*math.sin(a)),(.024,.009,.012),detail,-a)


def model(root, kind, cut, colors):
    if kind in ("milk","cream","marshmallow"):
        return dairy(root,kind,cut,colors)
    if kind in ("apple","peach","orange","watermelon","pineapple"):
        return orchard(root,kind,cut,colors)
    if kind=="banana":
        return bananas(root,cut,colors)
    if kind in ("strawberry","blackberry","raspberry","cherry","grape","blueberry"):
        return berries(root,kind,cut,colors)
    if kind in ("bok_choy","leek","broccoli","onion"):
        return leafy(root,kind,cut,colors)
    if kind in ("graham_cracker","corn","hotdog_bun","noodles"):
        return cereal(root,kind,cut,colors)
    if kind in ("bacon","sausage","pork"):
        return meats(root,kind,cut,colors)
    return small_goods(root,kind,cut,colors)


def main():
    kit.scene()
    manifest = {}
    sizes = {"whole":(1,1), "prepared":(1.12,.58), "cooking":(1.04,.85),
             "warning":(1.08,.92), "ruined":(.82,.48)}
    for kind in catalog_ids():
        variants = {}
        for state in STATES:
            root = node(f"{kind}_{state}")
            model(root,kind,state != "whole",materials(kind,state))
            bpy.context.view_layer.update()
            batch_materials(root)
            mesh = root.children[0].data
            width,height = sizes[state]
            floor = min(v.co.z for v in mesh.vertices)
            mesh.transform(Matrix.Diagonal((width,width,height,1)) @ Matrix.Translation((0,0,-floor)))
            variants[state] = root.name
        manifest[kind] = variants
    OUT.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/"dlc-ingredients.glb"), export_format="GLB", export_yup=True,
                              export_animations=False, export_lights=False, export_cameras=False)
    (OUT/"ingredients-manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")


if __name__=="__main__":
    main()
