import bpy,json,hashlib,struct
from pathlib import Path
D=Path(__file__).resolve().parent
glb=D/'roundtrip.glb'; b=glb.read_bytes(); n=struct.unpack_from('<I',b,12)[0]; j=json.loads(b[20:20+n])
nodes=j['nodes']; nm={x['name']:x for x in nodes}; parents={nodes[c]['name']:p['name'] for p in nodes for c in p.get('children',[])}
assert parents['hand_r_socket']=='hand_R' and parents['GripProbe']=='hand_r_socket'
assert max(abs(a-b) for a,b in zip(nm['hand_r_socket']['translation'],[0,-.02,.06]))<1e-5
assert max(abs(a-b) for a,b in zip(nm['hand_r_socket'].get('rotation',[0,0,0,1]),[0,0,0,1]))<1e-5
assert j['asset']['version']=='2.0' and len(j['skins'])==1 and len(j['animations'])==1 and j['animations'][0]['name']=='walk'
root_channels=[c for c in j['animations'][0]['channels'] if nodes[c['target']['node']]['name'] in ('root','ChefRig')]
binbase=20+n+8
def arrays(idx):
    a=j['accessors'][idx];v=j['bufferViews'][a['bufferView']]
    sz={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
    assert a['componentType']==5126 and 'sparse' not in a
    base=binbase+v.get('byteOffset',0)+a.get('byteOffset',0)
    return [struct.unpack_from('<'+'f'*sz,b,base+i*v.get('byteStride',sz*4)) for i in range(a['count'])]
for ch in root_channels:
    data=arrays(j['animations'][0]['samplers'][ch['sampler']]['output'])
    assert all(max(abs(x-y) for x,y in zip(row,data[0]))<1e-6 for row in data),ch
ranges=[(j['accessors'][s['input']]['min'][0],j['accessors'][s['input']]['max'][0]) for s in j['animations'][0]['samplers']]
assert all(abs(a)<1e-6 and abs(b-.6)<1e-6 for a,b in ranges),ranges
assert abs(nm['forward_arrow_shaft']['translation'][2]-.72)<1e-5
unit=nm['unit_marker_1u']; pos=j['accessors'][j['meshes'][unit['mesh']]['primitives'][0]['attributes']['POSITION']]
assert abs(pos['max'][1]-pos['min'][1]-1)<1e-5 and abs(unit['translation'][1]-.5)<1e-5

def sample(label):
    scene=bpy.context.scene; scene.render.fps=30; scene.render.fps_base=1
    rig=bpy.data.objects.get('ChefRig'); probe=bpy.data.objects.get('GripProbe'); mesh=bpy.data.objects.get('ChefFixtureBody')
    assert rig and rig.type=='ARMATURE' and probe and mesh and any(m.type=='ARMATURE' for m in mesh.modifiers)
    assert list(bpy.data.actions.keys())==['walk'],list(bpy.data.actions.keys())
    values=[]
    for f in [0,3,6,9,12,15,18]:
        scene.frame_set(f); bpy.context.view_layer.update()
        v=rig.matrix_world@rig.pose.bones['hand_r_socket'].head
        prop=probe.matrix_world.translation
        root=rig.matrix_world@rig.pose.bones['root'].head
        err=(v-prop).length
        values.append(dict(frame=f,socket=list(v),prop=list(prop),attach_error=err,root=list(root)))
        assert err<1e-4,(label,f,v,prop)
        assert root.length<1e-5
    from mathutils import Vector
    assert (Vector(values[0]['socket'])-Vector(values[-1]['socket'])).length<1e-5
    assert (Vector(values[0]['socket'])-Vector(values[3]['socket'])).length>.04
    return values
bpy.ops.wm.open_mainfile(filepath=str(D/'roundtrip.blend')); before=sample('reopened source')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=30
bpy.ops.import_scene.gltf(filepath=str(glb)); after=sample('re-import')
from mathutils import Vector
d=max((Vector(a['socket'])-Vector(z['socket'])).length for a,z in zip(before,after));assert d<1e-4,d
report={'status':'LOCAL_CHECKS_PASS','task':'T04','contract':'T03-v0.1','sha256':hashlib.sha256(glb.read_bytes()).hexdigest(),'bytes':glb.stat().st_size,
        'blender':bpy.app.version_string,'exporter':j['asset']['generator'],'glb_version':2,
        'basis':{'blender':'+Z up, -Y forward','glb':'+Y up, +Z forward','1u_world_height':1,'root_at_floor':True,'positive_glb_forward_axis':True},
        'clip':{'name':'walk','duration_seconds':.6,'static_exporter_baked_root_channels':len(root_channels),'root_motion':False,'checked_sample_frames':[0,3,6,9,12,15,18]},
        'socket':{'parent':'hand_R','local_glb_xyz':nm['hand_r_socket']['translation'],'prop':'GripProbe','max_reimport_world_error_u':d},
        'reopened_blend':before,'reimported_glb':after,
        'not_run':['W browser loader','Q G1 independent verdict','formal foot-contact targets','production asset validation']}
(D/'local-validation.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k not in ('reopened_blend','reimported_glb')},indent=2))
