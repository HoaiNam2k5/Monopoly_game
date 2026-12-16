"""Render imported GLBs, with the same camera, world and lights for both."""
from pathlib import Path
import bpy, sys
from mathutils import Vector
base=Path(__file__).resolve().parent
mode=sys.argv[sys.argv.index('--')+1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(base/('original/guardian.glb' if mode=='before' else 'guardian.glb')))
S=bpy.context.scene
S.frame_set(1)
exec(compile((base/"studio.py").read_text(encoding="utf-8-sig"),"studio.py","exec"))
for name,d,pt,scale,w,h in [
    ('board',(2,-5,5.6),(-.12,0,0),3.4,960,490),
    ('side',(0,-6,.3),(-.15,0,.06),3.4,960,430),
    ('front',(6,0,1),(.6,0,.06),1.68,540,480),
    ('head',(4,-5,2.6),(.702,0,.12),2.02,820,620)]:
    if '--quick' in sys.argv and name not in ('board','head'):continue
    C.location=Vector(pt)+Vector(d)
    C.data.ortho_scale=scale
    point(C,pt)
    S.render.resolution_x=w
    S.render.resolution_y=h
    S.render.filepath=str(base/f'{mode}-{name}.png')
    bpy.ops.render.render(write_still=True)
