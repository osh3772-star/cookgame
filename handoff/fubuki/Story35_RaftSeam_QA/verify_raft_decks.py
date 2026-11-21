import bpy, json
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
work=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(work/'rafts.glb'))
bpy.context.view_layer.update()
out={}
for name,offset,sign in [('S35_FryerRaft',-1.75,-1),('S35_PrepRaft',1.75,1)]:
    root=bpy.data.objects[name]
    delta=root.matrix_world.translation.copy()
    mesh=[o for o in root.children_recursive if o.type=='MESH']
    deck=next(o for o in mesh if 'bamboodeck' in o.name.lower().replace('_',''))
    def points(o): return [o.matrix_world @ v.co - delta for v in o.data.vertices]
    def bounds(vs):
        return [[round(min(v[a]*sgn for v in vs),5),round(max(v[a]*sgn for v in vs),5)] for a,sgn in ((0,1),(2,1),(1,-1))]
    vs=points(deck); polys=[list(p.vertices) for p in deck.data.polygons]
    tree=BVHTree.FromPolygons(vs,polys)
    rows=[]
    for dist in [.005,.025,.05,.075,.10,.15,.20]:
        zs=sign*dist-offset
        heights=[]
        for i in range(25):
            x=-3+i*.25
            pos,norm,face,_=tree.ray_cast(Vector((x,-zs,1.)),Vector((0,0,-1)),2.)
            heights.append(None if pos is None else round(pos.z,5))
        hits=[v for v in heights if v is not None]
        rows.append({'fromPhysicsSeam':dist,'hitCount':len(hits),'total':len(heights),'yMin':min(hits,default=None),'yMax':max(hits,default=None)})
    out[name]={'meshCount':len(mesh),'previewTranslation':[round(delta[0],5),round(delta[2],5),round(-delta[1],5)],'bounds':bounds([v for o in mesh for v in points(o)]),'deckBounds':bounds(vs),'sampleDeckRows':rows}
(work/'raft-seam-proof.json').write_text(json.dumps(out,indent=2))
print(json.dumps(out))
