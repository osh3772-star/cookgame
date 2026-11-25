"""Run from Blender's Text Editor. Local Surf map study, not a game mod."""
import bpy,math,sys,time,types
from mathutils import Vector,Quaternion
from bpy.types import Operator
class Drive:
 def __init__(self,s):
  self.scene=s
  self.truck=s.objects['vehicle_root']
  self.stops={o.name.split('::')[1]:o for o in s.objects if o.name.startswith('Stop::')}
  module=types.ModuleType('carnival_local_pilot_collision')
  sys.modules[module.__name__]=module
  exec(compile(bpy.data.texts['pilot_collision.py'].as_string(),'pilot_collision.py','exec'),module.__dict__)
  self.collision=module.PilotCollision(s)
  self.speed=0.0;self.yaw=float(self.truck.rotation_euler.z)
  self.active=None;self.floating=False
  self.wheels=[o for o in self.truck.children_recursive if o.name.lower().startswith('wheel')]
  self.wheel_base={o.name:o.rotation_quaternion.copy() for o in self.wheels}
  self.distance=0.
 def refresh(self):
  p=self.truck.location; g=self.collision.ground(p.x,p.y)
  f=False
  for o in self.truck.children_recursive:
   if o.name.startswith('W2 truck flotation pontoon'):
    o.hide_viewport=not f;o.hide_render=not f
  self.floating=f
  distances={k:(o.location-p).length for k,o in self.stops.items()}
  if self.active is None or distances.get(self.active,99)>1.52:
   self.active=min(distances,key=distances.get) if min(distances.values())<1.02 else None
  return self.active,self.floating
 def reset(self):
  self.truck.location=self.scene['carnival_spawn'];self.truck.rotation_euler.z=-1.15
  self.speed=0.;self.yaw=-1.15;self.distance=0.;self.refresh()
 def advance(self,dt,fwd,steer,brake):
  dt=max(0,min(.065,dt));p=self.truck.location.copy()
  if brake:self.speed*=max(0,1-dt*11.5)
  elif fwd:self.speed+=fwd*dt*5.0
  else:self.speed*=max(0,1-dt*4.5)
  self.speed=max(-2.15,min(3.6,self.speed))
  self.yaw+=-steer*dt*2.0*(1 if self.speed>=0 else -1)
  self.truck.rotation_euler.z=self.yaw
  q=self.collision.move(tuple(p),(-math.sin(self.yaw)*self.speed*dt,math.cos(self.yaw)*self.speed*dt))
  self.truck.location=q.position
  self.distance+=(self.truck.location-p).length*(1 if self.speed>=0 else -1)
  for w in self.wheels:
   w.rotation_mode='QUATERNION';w.rotation_quaternion=self.wheel_base[w.name]@Quaternion((1,0,0),self.distance/.126)
  if q.blocked:self.speed*=.81
  self.refresh()
 def advance_directional(self,dt,dx,dy,brake):
  dt=max(0.,min(float(dt),.05))
  start=self.truck.location.copy();v=Vector((dx,dy))
  if not brake and v.length_squared>0.:
   v.normalize()
   self.yaw=math.atan2(-v.x,v.y)
   self.speed=3.25
   q=self.collision.move(tuple(start),tuple(v*self.speed*dt))
   self.truck.location=q.position
   self.truck.rotation_euler.z=self.yaw
   self.distance+=(self.truck.location-start).length
   for wheel in self.wheels:
    wheel.rotation_mode='QUATERNION'
    wheel.rotation_quaternion=self.wheel_base[wheel.name]@Quaternion((1,0,0),self.distance/.126)
  else:
   self.speed=0.
  self.refresh()
def direction_keys(keys):
 return int(bool(keys&{'D','RIGHT_ARROW'}))-int(bool(keys&{'A','LEFT_ARROW'})), int(bool(keys&{'W','UP_ARROW'}))-int(bool(keys&{'S','DOWN_ARROW'}))

class CARNIVAL_OT_preview_drive(Operator):
 bl_idname='wm.carnival_preview_drive';bl_label='Carnival Direct Drive'
 _draw=None
 def invoke(self,context,event):
  import blf
  self.d=Drive(context.scene);self.d.reset();self.keys=set();self.t=time.perf_counter()
  self.timer=context.window_manager.event_timer_add(1/60,window=context.window)
  def overlay():
   blf.position(0,24,29,0);blf.size(0,15);blf.color(0,.92,.98,1,1)
   blf.draw(0,'CARNIVAL  |  WASD / arrows move  •  Space brake  •  R reset  •  Esc exit')
   if self.d.active:
    blf.position(0,24,56,0);blf.size(0,22);blf.color(0,.98,.84,.40,1);blf.draw(0,f'Carnival of Chaos  •  {self.d.active}')
   if self.d.floating:
    blf.position(0,24,80,0);blf.size(0,15);blf.color(0,.48,.90,1,1);blf.draw(0,'Mode: painted water lane')
  self._draw=bpy.types.SpaceView3D.draw_handler_add(overlay,(),'WINDOW','POST_PIXEL')
  context.window_manager.modal_handler_add(self);return {'RUNNING_MODAL'}
 def modal(self,context,event):
  if event.type=='WINDOW_DEACTIVATE':self.keys.clear();return {'PASS_THROUGH'}
  if event.type=='ESC' and event.value=='PRESS':self.cancel(context);return {'FINISHED'}
  if event.type in {'W','S','A','D','UP_ARROW','DOWN_ARROW','LEFT_ARROW','RIGHT_ARROW','SPACE','R'}:
   if event.value=='PRESS':
    self.keys.add(event.type)
    if event.type=='R':self.d.reset()
   elif event.value=='RELEASE':self.keys.discard(event.type)
   return {'RUNNING_MODAL'}
  if event.type=='TIMER':
   now=time.perf_counter()
   dx,dy=direction_keys(self.keys)
   self.d.advance_directional(now-self.t,dx,dy,'SPACE' in self.keys)
   self.t=now
   if context.area:context.area.tag_redraw()
   return {'RUNNING_MODAL'}
  return {'PASS_THROUGH'}
 def cancel(self,context):
  context.window_manager.event_timer_remove(self.timer)
  if self._draw:
   bpy.types.SpaceView3D.draw_handler_remove(self._draw,'WINDOW');self._draw=None
  if context.area:context.area.tag_redraw()
def _menu(self,context):self.layout.operator(CARNIVAL_OT_preview_drive.bl_idname)
def register():
 if not hasattr(bpy.types,'CARNIVAL_OT_preview_drive'):
  bpy.utils.register_class(CARNIVAL_OT_preview_drive)
  bpy.types.VIEW3D_MT_view.append(_menu)
if __name__=='__main__' and not bpy.app.background:
 register()
 def init():
  w=bpy.context.window
  if w is None:return
  layout=bpy.data.workspaces.get('Layout')
  if layout and w.workspace!=layout:w.workspace=layout;return .16
  area=next((x for x in w.screen.areas if x.type=='VIEW_3D'),None)
  if area:
   region=next(r for r in area.regions if r.type=='WINDOW')
   with bpy.context.temp_override(area=area,region=region):bpy.ops.wm.carnival_preview_drive('INVOKE_DEFAULT')
 bpy.app.timers.register(init,first_interval=.14)
