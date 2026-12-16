"""Rasterise the art-directed scale pattern directly in UV space, no shader nodes required on the web."""
import numpy as np
width,height=512,256
v,u=np.mgrid[:height,:width]
u=(u+.5)/width
v=np.clip(((v+.5)/height-.25)/.75,0,.99999)
belly=np.minimum(v,1-v)
def mix(a,b,t):return np.asarray(a)+(np.asarray(b)-a)*np.clip(t,0,1)[...,None]
def band(d,w):return np.clip(1-np.abs(d)/w,0,1)
row=np.floor(12*v)
y=(12*v)%1-.5
# Staggered scallops taper towards the tail. Use broader values on the spine.
x=(u**.75*19 + (row%2)*.5 + .96*y*y)%1
edge=np.minimum(x,1-x)
shade=.58*x+.32*(1-4*y*y)+.12*np.sin(row*1.6)
paint=mix([8,121,127],[60,236,179],shade)
paint*=1-.24*band(edge,.1)[...,None]
paint=mix(paint,[139,246,182],band(x-.106,.087)*.86)
paint=mix(paint,[245,192,74],band(x-.16,.15)*band(y,.18)*(row%3==0))
paint=mix(paint,[11,109,111],np.clip((belly-.405)*4,0,.28))
plates=(u**.76*23+belly*1.7)%1
under=mix([196,122,49],[255,235,175],.65*plates+.34)
under=mix(under,[117,74,42],band(plates,.092)*.65)
paint=mix(paint,under,(.213-belly)*250)
paint=mix(paint,[255,193,75],band(belly-.221,.011))
paint*=np.clip((1-u)*4+.7,.7,1)[...,None]
rough=np.where(belly<.22,.71,.48+.19*x)
def bake(label,pixels,srgb):
    im=bpy.data.images.new(label,width=width,height=height,alpha=False)
    im.colorspace_settings.name='sRGB' if srgb else 'Non-Color'
    rgba=np.ones((height,width,4),dtype=np.float32)
    rgba[:,:,:3]=np.where(pixels<=.04045,pixels/12.92,((pixels+.055)/1.055)**2.4) if srgb else pixels
    im.pixels.foreach_set(rgba.ravel())
    im.filepath_raw=str(base/(label+'.png'))
    im.file_format='PNG'
    im.save()
    im.pack()
    tex=nodes.new('ShaderNodeTexImage')
    tex.image=im
    return tex
tree=mesh.materials[0].node_tree
nodes=tree.nodes
shader=nodes.get('Principled BSDF')
albedo=bake('JadeScales',paint/255,True)
albedo.location=(-540,300)
tree.links.new(albedo.outputs['Color'],shader.inputs['Base Color'])
orm=bake('JadeORM',np.stack((np.ones_like(u),rough,np.zeros_like(u)),axis=-1),False)
orm.location=(-700,-80)
sep=nodes.new('ShaderNodeSeparateColor')
sep.location=(-380,-80)
tree.links.new(orm.outputs['Color'],sep.inputs[0])
tree.links.new(sep.outputs[1],shader.inputs['Roughness'])
tree.links.new(sep.outputs[2],shader.inputs['Metallic'])
# Smooth bind, maximum two weights per vertex. Rigid skull and paws follow their roots.
rig=bpy.data.armatures.new("Current")
arm=bpy.data.objects.new("River",rig)
S.collection.objects.link(arm)
bpy.context.view_layer.objects.active=arm
arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
count=12
names=['Crown']+['Wave.%02d'%i for i in range(1,count)]
for i,name in enumerate(names):
    b=rig.edit_bones.new(name)
    x=.47-i*.17
    b.head=(x,0,0)
    b.tail=(x,0,.1)
bpy.ops.object.mode_set(mode='OBJECT')
groups=[obj.vertex_groups.new(name=n) for n in names]
for j,x in enumerate(W):
    f=min(count-1,max(0,(.47-x)/.17))
    lo=int(f)
    groups[lo].add([j],1-(f-lo),'REPLACE')
    if f>lo:groups[lo+1].add([j],f-lo,'REPLACE')
obj.parent=arm
obj.modifiers.new("Streamline","ARMATURE").object=arm
for i,name in enumerate(names):
    b=arm.pose.bones[name]
    b.rotation_mode='XYZ'
    for fr in range(1,56,3):
        a=2*pi*(fr-1)/54-i*.55
        b.location=(0,.031*cos(a),-(.045+i*.009)*sin(a))
        b.rotation_euler=(.035*sin(a),.089*cos(a),.038*cos(a+.7))
        for attr in ['location','rotation_euler']:b.keyframe_insert(attr,frame=fr)
arm.animation_data.action.name="Tide"
S.frame_set(1)
bpy.context.view_layer.update()
# Keep the source ready for F12 without including the review rig in glTF.
S=bpy.context.scene
exec(compile((base/"studio.py").read_text(encoding="utf-8-sig"),"studio.py","exec"))
C.location=(1.88,5*-1,5.6)
point(C,(-.12,0,0))
C.data.ortho_scale=3.4
S.render.resolution_x,S.render.resolution_y=960,490
bpy.ops.object.select_all(action="DESELECT")
arm.select_set(True)
obj.select_set(True)
bpy.context.view_layer.objects.active=obj
bpy.ops.wm.save_as_mainfile(filepath=str(base/'guardian.blend'),compress=True)
