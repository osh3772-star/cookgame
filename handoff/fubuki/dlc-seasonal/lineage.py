import bpy, json,hashlib
def key(o):
 while o.parent:o=o.parent
 return o.name
def snapshot():
 s=bpy.context.scene
 def flat(m):return tuple(round(float(v),8) for row in m for v in row)
 def material(m):
  bs=m.node_tree.nodes.get('Principled BSDF') if m.use_nodes else None
  return (m.name,tuple(m.diffuse_color),tuple(bs.inputs['Base Color'].default_value) if bs else None)
 out={}
 for o in s.objects:
  if key(o)!='west_second_blue_scarf_spectator' and not o.name.startswith('Bleacher |'):continue
  v={'world':flat(o.matrix_world),'parent':o.parent.name if o.parent else None}
  if o.type=='MESH':
   v.update(verts=[tuple(x.co) for x in o.data.vertices], faces=[tuple(x.vertices) for x in o.data.polygons],mat=[material(x) for x in o.data.materials])
  if o.type=='ARMATURE':v['pose']={b.name:flat(b.matrix_basis) for b in o.pose.bones}
  out[o.name]=hashlib.sha256(json.dumps(v,sort_keys=True).encode()).hexdigest()
 return out
