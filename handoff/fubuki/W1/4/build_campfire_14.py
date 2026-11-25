import bpy,json,math
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;s=bpy.context.scene
o=bpy.data.collections['MAP_Roads'].objects['Campfire 1-2 to 1-3 gray north trunk'];vs=[o.matrix_world@v.co for v in o.data.vertices]
a=(vs[-1]+vs[-2])*.5;prev=(vs[-3]+vs[-4])*.5
raw=[(0,0),(.025,.45),(-.17,.94),(-.54,1.33),(-1.0,1.66),(-1.51,1.99),(-2.01,2.37),(-2.46,2.83),(-2.77,3.35),(-2.89,4.0),(-2.92,4.66),(-3.16,5.29),(-3.65,5.77),(-4.2,6.1),(-4.8,6.38),(-5.35,6.55),(-6.0,6.75)]
p=[a+Vector((x,y,0)) for x,y in raw]
def ribbon(name,w,col,mat,dz=0):
 vv=[]
 for i,q in enumerate(p):
  d=p[min(i+1,len(p)-1)]-(p[i-1] if i else prev);n=Vector((-d.y,d.x,0)).normalized()*w
  vv.extend((q-n+Vector((0,0,dz)),q+n+Vector((0,0,dz))))
 if not dz:vv[0:2]=vs[-2:]
 m=bpy.data.meshes.new(name);m.from_pydata(vv,[],[(j,j+2,j+3,j+1) for j in range(0,len(vv)-2,2)]);m.materials.append(mat);m.update()
 b=bpy.data.objects.new(name,m);col.objects.link(b)
ribbon('Campfire 1-3 to 1-4 gray north trunk',.58,bpy.data.collections['MAP_Roads'],o.data.materials[0])
ribbon('Campfire 1-4 wooded bank non-nav',2.03,bpy.data.collections['Scenery'],bpy.data.materials['Forest soil'],-.04)
c=bpy.data.collections['Stops'];m=bpy.data.materials['Stage numbers'];q=p[-3]
key='campfire-1-4';e=bpy.data.objects.new('Stop::'+key,None);c.objects.link(e);e.location=q
for nm,body,dy,z in [(key+' glyph','1-4',-.67,.020),('Nearby::'+key,'STAGE 1-4',.92,.052)]:
 f=bpy.data.curves.new(nm,'FONT');f.body=body;f.align_x='CENTER';f.size=.61;f.materials.append(m)
 ob=bpy.data.objects.new(nm,f);c.objects.link(ob);ob.location=q+Vector((.66,dy,z))
 if nm.startswith('Nearby::'):ob.hide_set(True);ob.hide_render=True
im=bpy.data.images.load(str(P/'원작/1-4-a.jpg'));im.pack();e=bpy.data.objects.new('Campfire 1-4 PS4',None);bpy.data.collections['Evidence'].objects.link(e);e.empty_display_type='IMAGE';e.data=im;e.hide_render=True;e.hide_viewport=True
s['campfire_northern_trunk_scope']='1-3 to 1-4 screen-framed candidate; Home branch at 1-4 and Kevin branch not joined.'
cam=s.camera;cam.location+=Vector((-.2,2.5,0));cam.data.ortho_scale=36
d=json.loads((P.parent/'campfire_native_13_work'/'route_geometry.json').read_text());assert (Vector(d['samples_world'][-1])-a).length<.001
d['stage_samples'][key]=len(d['samples_world'])+len(p)-4;d['samples_world']+=list(map(tuple,p[1:]));d['stage_positions'][key]=list(q)
(P/'route_geometry.json').write_text(json.dumps(d,indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Campfire_Home_1-4_Directional.blend'))
s.render.filepath=str(P/'Campfire_1-4_Preview.png');bpy.ops.render.render(write_still=True)
