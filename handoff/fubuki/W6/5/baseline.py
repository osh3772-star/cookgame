import bpy
s=bpy.data.scenes['story-6-5'];a=[o for o in s.objects if o.type=='ARMATURE'];r=[o for o in s.objects if '_ref_seat_' in o.name]
assert len(a)==len(r)==4 and all(len(o.data.bones)==5 for o in a)
print('Verified v33 actual prior four markers', [o.name for o in r])
