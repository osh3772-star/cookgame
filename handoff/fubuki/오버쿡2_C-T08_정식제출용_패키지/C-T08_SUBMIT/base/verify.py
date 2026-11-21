import bpy,math,struct,json,hashlib
from pathlib import Path
from mathutils import Matrix,Vector,Quaternion
D=Path(__file__).resolve().parent
C=json.loads((D/'contract.json').read_text())
p=D/'chef-base.glb';b=p.read_bytes()
assert b[:4]==b'glTF' and struct.unpack_from('<2I',b,4)==(2,len(b))
N=struct.unpack_from('<I',b,12)[0];d=json.loads(b[20:20+N]);base=28+N
assert b[24+N:28+N]==b'BIN\0'
nodes={v['name']:(i,v) for i,v in enumerate(d['nodes'])}
parents={c:v['name'] for v in d['nodes'] for c in v.get('children',[])}
letters={5120:('b',1),5121:('B',1),5122:('h',2),5123:('H',2),5125:('I',4),5126:('f',4)}
size={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(ai):
 a=d['accessors'][ai];v=d['bufferViews'][a['bufferView']];k,s=letters[a['componentType']];t=size[a['type']];off=base+a.get('byteOffset',0)+v.get('byteOffset',0)
 for i in range(a['count']):
  row=struct.unpack_from('<'+k*t,b,off+i*v.get('byteStride',s*t))
  if a.get('normalized') and k in 'BH':row=tuple(x/(255 if k=='B' else 65535) for x in row)
  yield row
def local(node):
 if 'matrix' in node:
  a=node['matrix'];return Matrix([[a[j*4+i] for j in range(4)] for i in range(4)])
 t=Vector(node.get('translation',[0,0,0]));q=node.get('rotation',[0,0,0,1]);s=node.get('scale',[1,1,1])
 return Matrix.LocRotScale(t,Quaternion([q[3],*q[:3]]),Vector(s))
def world(idx):
 n=d['nodes'][idx]; pa=parents.get(idx)
 return (world(nodes[pa][0]) if pa else Matrix.Identity(4))@local(n)
big=0;rot=0;sc=0
for n,(par,w) in (C['joints_gltf_parent_local']|C['sockets_gltf_parent_local']).items():
 i,x=nodes[n];assert parents.get(i)==par,(n,par,parents.get(i))
 big=max(big,max(abs(v-u) for v,u in zip(w,x.get('translation',[0]*3))))
 q=x.get('rotation',[0,0,0,1]);rot=max(rot,max(abs(a-b) for a,b in zip(q,[0,0,0,1])))
 sc=max(sc,max(abs(x-1) for x in x.get('scale',[1]*3)))
assert big<1e-5 and rot<1e-5 and sc<1e-5,(big,rot,sc)
assert len(d['skins'])==1
skin=d['skins'][0];inv=list(acc(skin['inverseBindMatrices']))
mesh_node=next((i for i,n in enumerate(d['nodes']) if n.get('skin')==0))
mesh_mat=world(mesh_node)
ib=0
for nd,a in zip(skin['joints'],inv):
 m=Matrix([[a[j*4+i] for j in range(4)] for i in range(4)])
 e=world(nd)@m-mesh_mat
 ib=max(ib,max(abs(v) for row in e for v in row))
assert ib<3e-5,ib
node=d['nodes'][mesh_node];tri=0; un=0;wv=0;floor=math.inf;height=-math.inf;ws=0
for prim in d['meshes'][node['mesh']]['primitives']:
 assert prim.get('mode',4)==4
 a=prim['attributes']; tri+=d['accessors'][prim['indices']]['count']//3
 for pts,wei,js in zip(acc(a['POSITION']),acc(a['WEIGHTS_0']),acc(a['JOINTS_0'])):
  q=mesh_mat@Vector(pts); floor=min(floor,q.y);height=max(height,q.y)
  f=sum(wei);ws=max(ws,abs(1-f));wv+=1
  if f<.001:un+=1
  assert all(j<len(inv) for j,w in zip(js,wei) if w>1e-6)
assert 3200<=tri<=5200 and not un and ws<5e-5,(tri,un,ws)
assert abs(floor)<1e-5 and abs(height-1.30)<.015,(floor,height)
# Blender re-import, world-space deformation under named hat-only rotation.
bpy.ops.wm.read_factory_settings(use_empty=True)
assert bpy.ops.import_scene.gltf(filepath=str(p),bone_heuristic='TEMPERANCE')=={'FINISHED'}
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');obj=next(o for o in bpy.context.scene.objects if o.type=='MESH')
assert all(x in rig.data.bones for x in C['joints_gltf_parent_local']|C['sockets_gltf_parent_local'])
def pts():
 bpy.context.view_layer.update()
 dg=bpy.context.evaluated_depsgraph_get();o=obj.evaluated_get(dg);m=o.to_mesh()
 try:return [o.matrix_world@v.co for v in m.vertices]
 finally:o.to_mesh_clear()
pre=pts();bone=rig.pose.bones['hat_pivot'];group=obj.vertex_groups['hat_pivot'].index
expected=[v.index for v in obj.data.vertices if any(g.group==group and g.weight>.95 for g in v.groups)]
bone.rotation_mode='XYZ';bone.rotation_euler[2]=.45
post=pts();move=[(x-y).length for x,y in zip(pre,post)];others=set(range(len(move)))-set(expected)
assert expected and max(move[i] for i in expected)>.06 and max(move[i] for i in others)<1e-5
wg=max(abs(sum(g.weight for g in v.groups)-1) for v in obj.data.vertices)
assert wg<5e-5
res={'scope':'T08 C-A work in progress; tools/carry/counter and downstream acceptance NOT measured',
 'gltf_triangle_count':tri,'gltf_floors_height':[floor,height],'gltf_max_local_translation_error':big,
 'gltf_max_identity_quat_error':rot,'gltf_max_unit_scale_error':sc,'largest_inverse_bind_residual':ib,
 'gltf_total_material_split_vertices':wv,'gltf_unweighted_vertex_count':un,'gltf_weight_sum_max_error':ws,
 'blender_reimport_weight_sum_max_error':wg,'hat_pivot_gltf_world_xyz':list(world(nodes['hat_pivot'][0]).translation),'hat_bound_vertex_count':len(expected),
 'hat_reimport_max_displacement':max(move[i] for i in expected),'non_hat_reimport_max_displacement':max(move[i] for i in others),
 'animation_clips_in_rest_base':[a['name'] for a in d.get('animations',[])],
 'sha256_glb':hashlib.sha256(b).hexdigest(),'sha256_blend':hashlib.sha256((D/'chef-base.blend').read_bytes()).hexdigest()}
(D/'verified.json').write_text(json.dumps(res,indent=2)+'\n')
print(res)
