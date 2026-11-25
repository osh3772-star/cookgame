import bpy,pathlib,json,math,hashlib,tempfile,sys
P=pathlib.Path(__file__).resolve().parents[1];Q=P/'qa_rounds'
R=json.loads((Q/'ROUND3-materials.json').read_text())
def get():
 bpy.context.view_layer.update();objs={};deps=bpy.context.evaluated_depsgraph_get()
 for o in bpy.context.scene.objects:
  if o.type=='MESH':
   eo=o.evaluated_get(deps); m=eo.to_mesh();v=[o.matrix_world@v.co for v in m.vertices];m.calc_loop_triangles()
   box=[q(x[i] for x in v) for q in (min,max) for i in range(3)]
   assert all(math.isfinite(x) for x in box)
   objs[o.name]={'p':o.parent.name if o.parent else None,'bbox':box,'tris':len(m.loop_triangles),'mats':[m.name if m else None for m in eo.data.materials]};eo.to_mesh_clear()
  elif o.type=='EMPTY':
   objs[o.name]={'p':o.parent.name if o.parent else None,'matrix':[float(x) for row in o.matrix_world for x in row]}
  else:objs[o.name]={'p':o.parent.name if o.parent else None,'other':o.type}
 return objs
def glb(Path):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(Path));return get()
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
a=[]
with tempfile.TemporaryDirectory(prefix='fubuki-qa4-') as temp:
 t=pathlib.Path(temp)
 for m in R:
  checked=[]
  for g in m.get('glbs',[]):
   p=P/g['f'];x=glb(p)
   f=t/p.name;bpy.ops.object.select_all(action='SELECT')
   bpy.ops.export_scene.gltf(filepath=str(f),use_selection=True,export_apply=True,export_extras=True)
   y=glb(f)
   both=set(x)&set(y)
   names_delta={'orig_only':sorted(set(x)-both),'after_only':sorted(set(y)-both)}
   bdiff=max([abs(v-w) for k in both if 'bbox'in x[k] and 'bbox'in y[k] for v,w in zip(x[k]['bbox'],y[k]['bbox'])]+[0])
   ediff=max([abs(v-w) for k in both if 'matrix' in x[k] and 'matrix' in y[k] for v,w in zip(x[k]['matrix'],y[k]['matrix'])]+[0])
   hdelta=[k for k in both if x[k]['p']!=y[k]['p']]
   tri0=sum(z.get('tris',0) for z in x.values());tri1=sum(z.get('tris',0) for z in y.values())
   mat=[k for k in both if sorted(x[k].get('mats',[]))!=sorted(y[k].get('mats',[]))]
   status='match' if not any([names_delta['orig_only'],names_delta['after_only'],hdelta,mat,bdiff>1e-5,ediff>1e-5,tri0!=tri1]) else 'review'
   checked.append({'asset':g['f'],'sha':sha(p),'input_bytes':p.stat().st_size,'copy_bytes':f.stat().st_size,'first_objects':len(x),'roundtrip_objects':len(y),'names':names_delta,'hierarchy_delta':hdelta,'bounds_dev_m':bdiff,'empty_transform_delta':ediff,'triangles':[tri0,tri1],'material_changes':mat,'result':status,'perf_note':'triangle count analytical only, map/runtime budget not specified'})
  a.append({'map':m['map'],'decision':m['decision'],'checks':checked,'coverage_note':'existing Blender-only study; deliberately no duplicate GLB' if not checked and m['decision']=='Blender partial' else 'no assembly because no project matching' if not checked else None})
(Q/'ROUND4-roundtrip.json').write_text(json.dumps(a,ensure_ascii=False,indent=2)+'\n')
cs=[x for m in a for x in m['checks']]
print('MAPS',len(a),'GLBS',len(cs),'MATCHES',sum(x['result']=='match' for x in cs),'REVIEW',[(x['asset'],x['names'],x['hierarchy_delta'][:5],x['triangles'],x['bounds_dev_m'],x['empty_transform_delta'],x['material_changes'][:2]) for x in cs if x['result']!='match'])
