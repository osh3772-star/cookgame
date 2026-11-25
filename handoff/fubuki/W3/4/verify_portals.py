import bpy,json,math
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
work=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(work/'castle.glb'))
root=bpy.data.objects['S34_CastleBackdrop']
bpy.context.view_layer.update()
mesh=[o for o in root.children_recursive if o.type=='MESH']
verts=[]; polys=[]; source=[]
for o in mesh:
    base=len(verts)
    verts.extend(o.matrix_world @ v.co for v in o.data.vertices)
    for p in o.data.polygons:
        polys.append([base+i for i in p.vertices]); source.append(o.name)
tree=BVHTree.FromPolygons(verts,polys)
def v(x,y,z): return Vector((x,-z,y))
pitch=math.radians(50);yaw=math.radians(35)
toward=v(math.cos(pitch)*math.sin(yaw),math.sin(pitch),math.cos(pitch)*math.cos(yaw))
portals={'cyan_outer':(-4.55,0,-1.85),'cyan_inner':(-1.75,.7,-2.55),'purple_inner':(1.75,.7,-2.55),'purple_outer':(4.55,0,-1.85)}
samples={}
for name,(x,y,z) in portals.items():
    n=0; hits=[]
    for iy in range(-4,5):
        for ix in range(-4,5):
            u=ix/4*.90;w=iy/4*.90
            if u*u+w*w>.90**2+1e-9: continue
            n+=1
            point=v(x+u*.445*.72,y+.6+w*.445*1.06,z+.015)
            loc,nor,index,dist=tree.ray_cast(point+toward*18,-toward,17.999)
            if index is not None:
                hits.append({'sample':[ix,iy],'mesh':source[index],'beforePortal':round(18-dist,5),'frontFacing':nor.dot(toward)>0})
    samples[name]={'samples':n,'hits':hits}
out={'root':root.name,'meshCount':len(mesh),'boundsGLTF':[[round(min(x[i]*sgn for x in verts),4),round(max(x[i]*sgn for x in verts),4)] for i,sgn in ((0,1),(2,1),(1,-1))],'projection':'KitchenCameraRig ortho_default pitch=50 yaw=35, separated backdrop only; no gameplay scene', 'portals':samples}
(work/'portal-visibility.json').write_text(json.dumps(out,indent=2))
print(json.dumps(out))
