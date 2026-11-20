import bpy, json, math, struct, hashlib
from pathlib import Path
from mathutils import Matrix, Vector, Quaternion

D=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.unit_settings.system='METRIC'; s.unit_settings.scale_length=1
s.render.fps=30; s.frame_start=0; s.frame_end=18
def mat(name, color):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);return m
blue=mat('Fixture_Blue',(.08,.31,.55)); white=mat('Fixture_Ivory',(.84,.83,.73))
skin=mat('Fixture_Clay',(.64,.35,.19)); dark=mat('Fixture_Shoes',(.07,.08,.08))
orange=mat('Fixture_Orange',(.92,.32,.08)); mint=mat('Fixture_Marker',(.19,.74,.54))
def geo(name,center,size,material,sphere=False):
    if sphere:bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,location=center)
    else:bpy.ops.mesh.primitive_cube_add(size=1,location=center)
    o=bpy.context.object;o.name=name
    for v in o.data.vertices:
        for j in range(3):v.co[j]*=size[j]
    o.data.materials.append(material)
    for p in o.data.polygons:p.use_smooth=sphere
    return o
a=bpy.data.armatures.new('ChefArmature');rig=bpy.data.objects.new('ChefRig',a);s.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
def bone(n,h,t,parent=None,deform=True):
    b=a.edit_bones.new(n);b.head=h;b.tail=t;b.use_deform=deform
    if parent:b.parent=a.edit_bones[parent]
    return b
bone('root',(0,0,0),(0,0,.12),deform=False)
bone('torso',(0,0,.43),(0,0,.79),'root')
bone('head',(0,0,.80),(0,0,1.10),'torso')
for S,sign in [('R',-1),('L',1)]:
    x=.25*sign; h=(.32*sign,-.025,.55)
    bone('arm_'+S,(x,0,.78),h,'torso')
    b=bone('hand_'+S,h,(h[0],h[1],h[2]+.07),'arm_'+S)
    if S=='R':
        # Child offset in Blender bone local basis. In exported glTF this is the named socket node.
        delta=b.matrix.to_3x3()@Vector((0,-.02,.06))
        pos=Vector(h)+delta
        bone('hand_r_socket',pos,pos+Vector((0,0,.035)),'hand_R',False)
    bone('leg_'+S,(.10*sign,0,.45),(.10*sign,0,.085),'root')
    bone('foot_'+S,(.10*sign,0,.085),(.10*sign,-.11,.085),'leg_'+S)
bpy.ops.object.mode_set(mode='OBJECT')
parts=[]
def part(n,center,size,m,b):
    o=geo(n,center,size,m,True)
    g=o.vertex_groups.new(name=b);g.add(list(range(len(o.data.vertices))),1,'REPLACE'); parts.append(o)
part('Jacket',(0,0,.65),(.238,.153,.25),blue,'torso')
part('Apron',(0,-.116,.61),(.20,.065,.19),white,'torso')
part('Head',(0,-.022,.962),(.218,.174,.193),skin,'head')
part('HatBand',(0,0,1.122),(.166,.144,.084),white,'head')
part('HatCrown',(0,0,1.208),(.205,.165,.092),white,'head')
part('Nose',(0,-.187,.955),(.048,.051,.046),skin,'head')
for S,sign in [('R',-1),('L',1)]:
    part('Sleeve_'+S,(.272*sign,0,.706),(.088,.091,.138),blue,'arm_'+S)
    part('Hand_'+S,(.33*sign,-.029,.536),(.063,.061,.073),skin,'hand_'+S)
    part('Leg_'+S,(.10*sign,0,.255),(.072,.073,.18),blue,'leg_'+S)
    part('Shoe_'+S,(.10*sign,-.041,.066),(.083,.118,.066),dark,'foot_'+S)
bpy.ops.object.select_all(action='DESELECT')
for o in parts:o.select_set(True)
bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join()
mesh=bpy.context.object;mesh.name='ChefFixtureBody'; w=mesh.matrix_world.copy(); mesh.parent=rig;mesh.matrix_world=w
mod=mesh.modifiers.new('ChefFixtureSkin','ARMATURE');mod.object=rig
geo('unit_marker_1u',(.89,.24,.5),(.053,.053,1),mint)
geo('forward_arrow_shaft',(0,-.72,.012),(.052,.40,.024),orange)
me=bpy.data.meshes.new('ForwardTipGeometry');me.from_pydata([(-.12,-.86,.025),(.12,-.86,.025),(0,-1.08,.025)],[],[(0,2,1)]);me.update()
arrow=bpy.data.objects.new('forward_arrow_tip',me);s.collection.objects.link(arrow);arrow.data.materials.append(orange)
probe=geo('GripProbe',(0,0,0),(.12,.12,.12),orange)
probe.parent=rig;probe.parent_type='BONE';probe.parent_bone='hand_r_socket'
probe.matrix_parent_inverse=Matrix.Translation((0,-.035,0))
probe.matrix_basis=Matrix.Identity(4)

for frame in (0,3,6,9,12,15,18):
    p=frame/18*2*math.pi
    for S,factor in [('R',1),('L',-1)]:
        swing=factor*math.cos(p)
        lift=max(0.0,factor*math.sin(p))
        for b,angle in [('leg_'+S,.31*swing),('foot_'+S,-.14*swing+.12*lift),('arm_'+S,-.23*swing)]:
            pb=rig.pose.bones[b];pb.rotation_mode='XYZ';pb.rotation_euler=(angle,0,0)
            pb.keyframe_insert('rotation_euler',frame=frame)
act=rig.animation_data.action;act.name='walk'
act.use_fake_user=True
walkmeta={'clip':'walk','loop':True,'root_motion':False,'source_fps':30,'frames_inclusive':[0,18],'duration_seconds':.6,
          'timing_status':'fixture_provisional_not_source_measurement','contract_rev':'T03-v0.1'}
s.frame_set(0)
s['contract_revision']='T03-v0.1';s['scope']='T04 G0 fixture only'
bpy.ops.wm.save_as_mainfile(filepath=str(D/'roundtrip.blend'))
bpy.ops.export_scene.gltf(filepath=str(D/'roundtrip.glb'),export_format='GLB',export_yup=True,
                         export_animations=True,export_animation_mode='ACTIONS',export_frame_range=True,
                         export_force_sampling=True,export_def_bones=False)
(D/'walk-fixture.json').write_text(json.dumps(walkmeta,indent=2)+'\n')
