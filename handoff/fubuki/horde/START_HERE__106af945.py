"""Horde selected-route direct drive. It does not launch game levels."""
import bpy, blf, math, sys,time,types
from mathutils import Vector
def module(name):
 key='horde_local_'+name
 if key in sys.modules:return sys.modules[key]
 t=bpy.data.texts.get(name+'.py');assert t
 m=types.ModuleType(key);sys.modules[key]=m
 exec(compile(t.as_string(),name+'.py','exec'),m.__dict__)
 return m
core=module('drive_core')
collision=module('pilot_collision')
class Session:
 def __init__(self,s):
  self.s=s;self.truck=s.objects['QA truck movable root']
  self.stages={o.name[6:]:o.location.copy() for o in s.objects if o.name.startswith('Stop::')}
  self.physics=collision.PilotCollision(s,radius=.27,step_height=.16,clearance=.025)
  self.spawn=Vector(s['horde_direct_spawn']);self.start_yaw=float(s['horde_direct_yaw'])
  self.reset()
 def reset(self):
  self.truck.location=self.spawn.copy();self.truck.rotation_euler.z=self.start_yaw
  self.yaw=self.start_yaw;self.speed=0.;self.velocity=Vector((0.,0.));self.active=None;self.refresh()
 def refresh(self):
  p=self.truck.location
  self.active=core.update_selection(self.active,self.stages,p.x,p.y,.88,1.17)
  for o in self.s.objects:
   if o.name.startswith('Nearby::'):
    see=self.active==o.name[8:];o.hide_set(not see);o.hide_render=not see
  return self.active
 def move_delta(self,dx,dy):
  r=self.physics.move(tuple(self.truck.location),(dx,dy));self.truck.location=r.position;self.refresh();return r
 def advance(self,dt,horizontal,vertical,brake=False):
  dt=max(0.,min(.075,dt))
  request=Vector((horizontal,vertical))
  if request.length>1.:request.normalize()
  factor=0. if brake else 2.85
  target=request*factor; diff=target-self.velocity
  step=dt*(21. if brake else 11.)
  self.velocity+=diff if diff.length<=step else diff.normalized()*step
  r=self.move_delta(*(self.velocity*dt))
  if r.blocked:self.velocity*=.55
  self.speed=self.velocity.length
  if self.speed>.02:
   self.yaw=math.atan2(-self.velocity.x,self.velocity.y)
   self.truck.rotation_euler.z=self.yaw
  return r
def axes(keys):
 return (int(bool(keys&{'D','RIGHT_ARROW'}))-int(bool(keys&{'A','LEFT_ARROW'})),
         int(bool(keys&{'W','UP_ARROW'}))-int(bool(keys&{'S','DOWN_ARROW'})))
class HORDE_OT_drive(bpy.types.Operator):
 bl_idname='view3d.horde_direct_drive'
 bl_label='Drive Horde Map'
 running=False
 keys_supported={'W','A','S','D','UP_ARROW','DOWN_ARROW','LEFT_ARROW','RIGHT_ARROW','SPACE','R','ESC'}
 def draw_hud(self):
  if not bpy.context.region:return
  n=0;blf.size(n,18)
  v=self.session.active
  blf.color(n,.58,.96,.90,1.);blf.position(n,22,51,0)
  blf.draw(n,'HORDE / Stage '+v.removeprefix("horde-") if v else 'HORDE / Approach a stage')
  blf.size(n,13);blf.color(n,.91,.98,.99,1.);blf.position(n,22,27,0)
  blf.draw(n,'WASD / Arrows Move     Space Brake     R Reset     Esc Exit')
 def invoke(self,context,event):
  if type(self).running:return {'CANCELLED'}
  if context.window is None or context.area is None or context.area.type!='VIEW_3D':
   self.report({'WARNING'},'Start from 3D View: F3 > Drive Horde Map');return {'CANCELLED'}
  self.win=context.window;self.area=context.area;self.session=Session(context.scene);self.keys=set();self.last=time.perf_counter()
  self.timer=context.window_manager.event_timer_add(1/60,window=self.win)
  self.handler=bpy.types.SpaceView3D.draw_handler_add(self.draw_hud,(),'WINDOW','POST_PIXEL')
  type(self).running=True;context.window_manager.modal_handler_add(self);return {'RUNNING_MODAL'}
 def stop(self,context):
  bpy.types.SpaceView3D.draw_handler_remove(self.handler,'WINDOW');context.window_manager.event_timer_remove(self.timer)
  type(self).running=False; self.area.tag_redraw()
 def cancel(self,context): self.stop(context)
 def modal(self,context,event):
  if event.type=='WINDOW_DEACTIVATE':self.keys.clear()
  if event.type in self.keys_supported:
   old=event.type in self.keys
   if event.value=='PRESS':
    self.keys.add(event.type)
    if event.type=='ESC':self.stop(context);return {'FINISHED'}
    if event.type=='R' and not old:self.session.reset()
   elif event.value=='RELEASE':self.keys.discard(event.type)
   return {'RUNNING_MODAL'}
  if event.type=='TIMER':
   now=time.perf_counter();dt=now-self.last;self.last=now
   self.session.advance(dt,*axes(self.keys),'SPACE' in self.keys)
   self.area.tag_redraw();return {'RUNNING_MODAL'}
  return {'PASS_THROUGH'}
def register():
 prev=getattr(bpy.types,'HORDE_OT_drive',None)
 if prev is not None and getattr(prev,'running',False):return
 if prev is not None:bpy.utils.unregister_class(prev)
 bpy.utils.register_class(HORDE_OT_drive)
if __name__=='__main__':register()
