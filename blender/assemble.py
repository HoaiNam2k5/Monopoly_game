"""Editable Dalat overview, reusing the web layout and linked tile geometry."""
from pathlib import Path
import bpy, json, math
ROOT=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
data=json.loads((ROOT/'anchors.json').read_text())
assert len(set((a['x'],a['z']) for a in data))==40
def load(name,location=(0,0,0),scale=1):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.gltf(filepath=str(ROOT.parent/'public/models'/(name+'.glb')))
    objects=list(bpy.context.selected_objects)
    parent=bpy.data.objects.new(name+' | anchor',None)
    scene.collection.objects.link(parent)
    for ob in objects:
        if ob.parent is None: ob.parent=parent
    parent.location=location
    parent.scale=(scale,)*3
    return objects
# Match the extruded WebGL board, including the four corner streets.
def slab(name, outline, z, depth, color, bevel):
    n=len(outline)
    points=[(x,y,h) for h in (z,z+depth) for x,y in outline]
    faces=[tuple(range(n)), tuple(reversed(range(n,2*n)))]
    for i in range(n):
        j=(i+1)%n
        faces.append((j,i,i+n,j+n))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    mesh.update()
    ob=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(ob)
    mat=bpy.data.materials.get(color) or bpy.data.materials.new(color)
    mat.diffuse_color=tuple((int(color[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    mesh.materials.append(mat)
    mod=ob.modifiers.new('Soft edge','BEVEL')
    mod.width=bevel
    mod.segments=3

def point(i,k=1):
    a=data[i%40]
    return (a['x']*k,-a['z']*k)
for k,z,d,c in [(1.097,-.56,.24,'733c45'),(1.106,-.32,.13,'ffa938'),
               (1.095,-.19,.114,'864432'),(1.096,-.076,.044,'ffd074'),(.91,-.032,.01,'72b983')]:
    slab('Base', [point(i,k) for i in (0,10,20,30)],z,d,c,.016)
base=bpy.data.objects.new('Diamond depth',None)
scene.collection.objects.link(base)
base.scale.y=6.55/7
land=load('dalat')[0].parent
land.parent=base
land.rotation_euler.z=math.pi/4
for i,a in enumerate(data):
    def seam(j,k):
        return tuple(.52*u+.48*v for u,v in zip(point(i,k),point(i+j,k)))
    outer=[seam(-1,1.087),point(i,1.087),seam(1,1.087)]
    inner=[seam(1,.907),point(i,.907),seam(-1,.907)]
    slab(f"{i:02} {a['name']}",outer+inner,-.16,.17,'fff8ea',.033)
for i,n in enumerate([0,12,23,34,3,16,27]):
    t=data[n]['solo']
    load('pawn'+str(i) if i<4 else 'dalat-house'+str(i-3),(t['x'],-t['z'],.012),t['scale'] if i<4 else .72)
for side in [-1,1]:
    load('chance' if side<0 else 'luck',(side*2.14/math.sqrt(2),side*2.14/math.sqrt(2),.105))[0].parent.rotation_euler.z=math.pi/4
    load('die',(side*.58,0,.56))
cfg=json.loads((ROOT/'config.json').read_text())
r=math.radians(cfg['cameraTilt'])
d=cfg['cameraDistance']
bpy.ops.object.camera_add(location=(0,-d*math.sin(r),d*math.cos(r)))
cam=scene.camera=bpy.context.object
cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='PERSP'
cam.data.lens=cam.data.sensor_width*d/15.65
scene.render.resolution_x=1565
scene.render.resolution_y=1105
bpy.ops.object.light_add(type='SUN',location=(4,-5,10))
sun=bpy.context.object
sun.data.energy=2.2
sun.rotation_euler=(.4,-.46,-.3)
scene.world=bpy.data.worlds.new('Lavender')
scene.world.color=(.52,.5,.67)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.overlay.show_overlays=False
        view.region_3d.view_perspective='CAMERA'
        view.shading.type='MATERIAL'
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Dalat.blend'),compress=True)

