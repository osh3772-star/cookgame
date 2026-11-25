import bpy,sys,types
from mathutils import Vector
def source(key):
 name='_moon14_fixture_'+key
 mod=types.ModuleType(name);sys.modules[name]=mod
 t=bpy.data.texts[key+'.py']; exec(compile(t.as_string(),t.name,'exec'),mod.__dict__);return mod
core=source('drive_core'); collision=source('pilot_collision')
keys={'W','UP_ARROW','S','DOWN_ARROW','A','LEFT_ARROW','D','RIGHT_ARROW','SPACE','R','ESC'}
class Session:
 def __init__(self,s):
  self.scene=s;self.car=s.objects['Moon Harvest 1-4 · reusable orange truck'];self.spawn=s.objects['Moon Harvest 1-4 fixture start'].location.copy()
  self.mark=s.objects['Stop::moon-harvest-1-4'].location.copy();self.card=s.objects['MOON 1-4 QA proximity text'];self.collision=collision.PilotCollision(s);self.reset()
 def reset(self):
  self.car.location=self.spawn;self.heading=float(self.scene.objects['Moon Harvest 1-4 fixture start']['yaw']);self.car.rotation_euler=(0,0,self.heading);self.v=0.;self.active=None;self.refresh()
 def refresh(self):
  self.active=core.update_selection(self.active,{'moon14':self.mark},self.car.location.x,self.car.location.y,.78,1.03)
  self.card.hide_viewport=self.active is None;self.card.hide_render=self.active is None
 def sample(self,pressed,dt):
  def axis(positive,negative):return int(bool(positive & pressed))-int(bool(negative & pressed))
  t=axis({'W','UP_ARROW'},{'S','DOWN_ARROW'}); a=axis({'A','LEFT_ARROW'},{'D','RIGHT_ARROW'})
  self.v,self.heading,delta=core.step_controls(self.v,self.heading,t,a,'SPACE' in pressed,dt,2.25)
  if abs(delta[0])+abs(delta[1])>1e-7:
   m=self.collision.move(self.car.location,delta);self.car.location=m.position
  self.car.rotation_euler.z=self.heading;self.refresh()
class MOON14_OT_fixture_driver(bpy.types.Operator):
 bl_idname='view3d.moon14_fixture_driver'
 bl_label='Drive Moon Harvest 1-4 local evidence fixture'
 def invoke(self,ctx,event):
  self.input=set();self.d=Session(ctx.scene);self.timer=ctx.window_manager.event_timer_add(1/60,window=ctx.window)
  ctx.window_manager.modal_handler_add(self);return {'RUNNING_MODAL'}
 def modal(self,ctx,event):
  k=event.type
  if k=='WINDOW_DEACTIVATE':self.input.clear()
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
 if not hasattr(bpy.types,'MOON14_OT_fixture_driver'):bpy.utils.register_class(MOON14_OT_fixture_driver)
 bpy.ops.view3d.moon14_fixture_driver('INVOKE_DEFAULT')
