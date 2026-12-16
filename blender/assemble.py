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
load('plinth')
load('dalat')
tile=load('tile')[0]
for a in data:
    ob=tile if a['id']==0 else tile.copy()
    if ob!=tile:scene.collection.objects.link(ob)
    ob.name=f"{a['id']:02} {a['name']}"
    ob.location=(a['x'],-a['z'],0)
for i,n in enumerate([0,12,23,34,3,16,27]):
    t=data[n]['solo']
    load('pawn'+str(i) if i<4 else 'dalat-house'+str(i-3),(t['x'],-t['z'],.012),t['scale'] if i<4 else .72)
for side in [-1,1]:
    load('chance' if side<0 else 'luck',(side*2.14,0,.105))
    load('die',(side*.58,0,.56))
cfg=json.loads((ROOT/'config.json').read_text())
r=math.radians(cfg['cameraTilt'])
d=cfg['cameraDistance']
bpy.ops.object.camera_add(location=(0,-d*math.sin(r),d*math.cos(r)))
cam=scene.camera=bpy.context.object
cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='PERSP'
cam.data.lens=cam.data.sensor_width*d/14.9
scene.render.resolution_x=1490
scene.render.resolution_y=1240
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

