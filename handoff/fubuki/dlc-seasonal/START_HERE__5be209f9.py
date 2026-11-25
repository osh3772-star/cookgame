import bpy,sys,types,math
from mathutils import Vector
def source(key):
 name='_winter12_fixture_'+key
 mod=types.ModuleType(name);sys.modules[name]=mod
 t=bpy.data.texts[key+'.py']; exec(compile(t.as_string(),t.name,'exec'),mod.__dict__);return mod
core=source('drive_core'); collision=source('pilot_collision')
keys={'W','UP_ARROW','S','DOWN_ARROW','A','LEFT_ARROW','D','RIGHT_ARROW','SPACE','R','ESC'}
class Session:
 def __init__(self,s):
  self.scene=s;self.car=s.objects['Winter Wonderland 1-2 · reusable orange truck'];self.spawn=s.objects['Winter Wonderland 1-2 fixture start'].location.copy()
  self.marks={f'1-{i}':s.objects[f'Stop::winter-1-{i}'].location.copy() for i in (1,2)};self.card=s.objects['WINTER QA proximity text'];self.collision=collision.PilotCollision(s);self.reset()
 def reset(self):
  self.car.location=self.spawn;self.heading=float(self.scene.objects['Winter Wonderland 1-2 fixture start']['yaw']);self.car.rotation_euler=(0,0,self.heading);self.v=0.;self.direct=Vector((-math.sin(self.heading),math.cos(self.heading),0));self.active=None;self.refresh()
 def refresh(self):
  self.active=core.update_selection(self.active,self.marks,self.car.location.x,self.car.location.y,.78,1.03)
  self.card.hide_viewport=self.active is None;self.card.hide_render=self.active is None
  if self.active:
   self.card.data.body=self.active; self.card.location=self.marks[self.active]+Vector((0,.13,.75))
 def sample(self,pressed,dt):
  def axis(positive,negative):return int(bool(positive & pressed))-int(bool(negative & pressed))
  dt=max(0.,min(.05,float(dt)))
  x=axis({'D','RIGHT_ARROW'},{'A','LEFT_ARROW'})
  y=axis({'W','UP_ARROW'},{'S','DOWN_ARROW'})
  request=Vector((x,y,0))
  if request.length_squared and 'SPACE' not in pressed:
   request.normalize()
   if self.direct.dot(request)<.5:self.v=min(self.v,2.25*.62)
   self.direct=request
   self.v=min(2.25,self.v+10.5*dt)
   turn=(math.atan2(-x,y)-self.heading+math.pi)%(2*math.pi)-math.pi
   self.heading+=max(-12*dt,min(12*dt,turn))
  else:self.v=max(0.,self.v-(25. if 'SPACE' in pressed else 15.)*dt)
  d=self.direct*self.v*dt
  if d.length_squared>1e-12:
   old=self.car.location.copy()
   m=self.collision.move(old,(d.x,d.y));self.car.location=m.position
   if m.blocked and (self.car.location-old).length<.001:self.v=0.
  self.car.rotation_euler.z=self.heading;self.refresh()
class WINTER12_OT_fixture_driver(bpy.types.Operator):
 bl_idname='view3d.winter12_fixture_driver'
 bl_label='Drive Winter Wonderland 1-2 local evidence fixture'
 def invoke(self,ctx,event):
  self.input=set();self.d=Session(ctx.scene);self.timer=ctx.window_manager.event_timer_add(1/60,window=ctx.window)
  ctx.window_manager.modal_handler_add(self);return {'RUNNING_MODAL'}
 def modal(self,ctx,event):
  k=event.type
  if k=='WINDOW_DEACTIVATE':self.input.clear();self.d.v=0.
  if k in keys:
   if event.value=='PRESS':
    if k=='ESC':self.cancel(ctx);return {'FINISHED'}
    if k=='R':self.d.reset()
    self.input.add(k)
   elif event.value=='RELEASE':self.input.discard(k)
   return {'RUNNING_MODAL'}
  if k=='TIMER':
   self.d.sample(self.input,1/60)
   for a in ctx.screen.areas:
    if a.type=='VIEW_3D':a.tag_redraw()
   return {'RUNNING_MODAL'}
  return {'PASS_THROUGH'}
 def cancel(self,ctx):ctx.window_manager.event_timer_remove(self.timer)
if __name__=='__main__':
 if not hasattr(bpy.types,'WINTER12_OT_fixture_driver'):bpy.utils.register_class(WINTER12_OT_fixture_driver)
 bpy.ops.view3d.winter12_fixture_driver('INVOKE_DEFAULT')
