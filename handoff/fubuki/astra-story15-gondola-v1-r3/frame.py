scene=bpy.context.scene
scene.camera.data.ortho_scale=13.4
target=artifacts.file(name='story15-gondola-preview-final.png',media_type='image/png')
scene.render.filepath=str(target.path)
scene.render.image_settings.media_type='IMAGE'
scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True)
target.publish()
result={'camera':scene.camera.name,'ortho_scale':scene.camera.data.ortho_scale,'change':'Extra framing margin around suspension rope tips; geometry unchanged.'}

