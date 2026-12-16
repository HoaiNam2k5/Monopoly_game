from mathutils import Vector
S.render.engine='CYCLES'
S.cycles.samples=6
S.cycles.use_denoising=True
S.render.resolution_percentage=100
S.view_settings.view_transform='AgX'
S.view_settings.look='AgX - Medium High Contrast'
S.world=bpy.data.worlds.new('Dusk')
S.world.color=(.085,.12,.19)
def point(obj,pt):
    obj.rotation_euler=(Vector(pt)-obj.location).to_track_quat('-Z','Y').to_euler()
for pos,energy,color,size in [((3,-4,6),530,(1,.87,.7),4),((-2,-3,2),180,(.48,.75,1),4),((-2,3,3),560,(.85,1,.98),3)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    l=bpy.context.object
    l.data.energy=energy
    l.data.color=color
    l.data.shape='DISK'
    l.data.size=size
    point(l,(0,0,0))
bpy.ops.object.camera_add()
C=S.camera=bpy.context.object
C.data.type='ORTHO'
