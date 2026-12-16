"""Independent toy assets, Blender Z-up -> glTF Y-up. Board positions live in layout.ts."""
import bpy, json, math
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parent
OUT=ROOT.parent/'public/models'
OUT.mkdir(parents=True,exist_ok=True)
cfg=json.loads((ROOT/'config.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
def paint(label,hexcol,metal=0):
    m=bpy.data.materials.new(label)
    m.diffuse_color=(*[(int(hexcol[i:i+2],16)/255)**2.2 for i in [0,2,4]],1)
    m.use_nodes=True
    shader=m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value=m.diffuse_color
    shader.inputs["Roughness"].default_value=.4
    shader.inputs["Metallic"].default_value=metal
    m.roughness=.4
    m.metallic=metal
    return m
honey=paint('Honey gold','f7ad37',.18)
lemon=paint('Gilded edge','ffe28f',.15)
wood=paint('Walnut','704134')
ivory=paint('Porcelain','fffaf0')
enamel=paint('Ivory enamel','ffffff')
ink=paint('Ink','352446')
ruby=paint('Ruby','f53f56')
parts=[]
def base(name,m):
    ob=bpy.context.object
    ob.name=name
    ob.data.materials.append(m)
    parts.append(ob)
    return ob
def box(name,dims,z,rad,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,z))
    ob=base(name,m)
    ob.dimensions=dims
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mod=ob.modifiers.new('Rolled edge','BEVEL')
    mod.width=rad
    mod.segments=6 if rad>.06 else cfg['bevelSegments']
    mod.harden_normals=True
    ob.modifiers.new('Soft normals','WEIGHTED_NORMAL')
    return ob
def jewel(x,y,z,r,material):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=r,location=(x,y,z))
    ob=base("Cabochon",material)
    ob.scale.z=.52
def export(name,x):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in parts: ob.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    obj=bpy.context.object
    obj.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',use_selection=True,export_animations=False,export_yup=True)
    obj.location.x=x
    parts.clear()
for size,z,h,m in [(11.27,-.49,.32,wood),(11.34,-.34,.11,honey),(11.28,-.265,.1,lemon),(11.07,-.21,.07,wood)]:
    box('Plinth',(size,size,h),z,min(.14,h*.46),m)
# Raised brass rails with jewel-set corner caps
teal=paint("Peacock glass","1cbab5",.12)
for sign in [-1,1]:
    for i in range(2):
        rail=box("Gold fillet",(11.18,.118,.137),-.105,.051,honey)
        rail.rotation_euler.z=i*math.pi/2
        rail.location[1-i]=sign*5.57
        trim=box("Pinstripe",(11.17,.044,.043),-.036,.019,lemon)
        trim.rotation_euler.z=i*math.pi/2
        trim.location[1-i]=sign*5.57
        for pos in [-4,-2,0,2,4]:
            x,y=(pos,sign*5.57) if i==0 else (sign*5.57,pos)
            jewel(x,y,-.006,.062,lemon)
    for direction in [-1,1]:
        x,y=5.54*sign,5.54*direction
        jewel(x,y,-.07,.204,honey)
        jewel(x,y,.004,.15,lemon)
        jewel(x,y,.044,.109,teal)
export('plinth',0)
w=cfg['tileWidth']
box('Tile',(w,w,.18),-.09,.08,enamel)
export('tile',6.4)
for i,(name,col) in enumerate([('chance','ec830b'),('luck','7828bd')]):
    cover=paint(name+' foil',col)
    x,y=cfg['deckWidth'],cfg['deckDepth']
    for k in range(5):
        box('Card',(x,y,.062),.06*k+.03,.03,cover if k%2==0 else ivory)
    box('Frame',(x-.08,y-.08,.032),.31,.015,lemon)
    box('Cushion',(x-.15,y-.15,.034),.325,.016,cover)
    inset=paint(name+" lacquer", "ffa910" if not i else "9e44ed")
    box("Medallion",(x-.28,y-.32,.031),.34,.015,inset)
    for sx in [-1,1]:
        for sy in [-1,1]:
            jewel(sx*(x/2-.134),sy*(y/2-.136),.348,.048,lemon)
    export(name,8+2*i)
s=cfg['dieSide']
box('Die',(s,s,s),0,.173,paint('Rose porcelain','fff0f3'))
# face normal (Three): 1 up, 6 down, 2 front, 5 back, 3 right, 4 left
faces=[(0,0,1),(0,-1,0),(1,0,0),(-1,0,0),(0,1,0),(0,0,-1)]
for number,normal in enumerate(faces,1):
    n=Vector(normal)
    u=Vector((1,0,0) if n.x==0 else (0,1,0))
    v=n.cross(u)
    for pip in [[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][number-1]:
        at=n*(s/2-.004)+(u*(pip%3-1)+v*(pip//3-1))*s*.248
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.1 if number==1 else .071,location=at)
        ob=base('Dot',ruby if number in (1,4) else ink)
        ob.scale=tuple(.19 if a else 1 for a in n)
        for p in ob.data.polygons:p.use_smooth=True
export('die',12)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'table.blend'))
