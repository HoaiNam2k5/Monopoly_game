"""Blender -b --factory-startup -P blender/vistas.py -- [--draft] [map ...]
Orthographic continuations of the four tabletop districts. No image inputs.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import landscape as g
from landscape import (bpy, rand, pick, random, cos, sin, tau, basis, orb,
                       cyl, beam, ring, pool, lathe, house, tree, gold, ivory)

out = g.ROOT / 'public' / 'vistas'
out.mkdir(exist_ok=True)
for path in ['test-results','.deploy']:
    (g.ROOT/path).mkdir(exist_ok=True)
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
draft = '--draft' in args
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 5 if draft else 12
scene.cycles.max_bounces = 0
scene.cycles.use_denoising = False
scene.view_settings.view_transform = 'Standard'
scene.render.resolution_x = 1920
scene.render.resolution_y = 1200
scene.render.resolution_percentage = 40 if draft else 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 92
bpy.ops.object.camera_add(location=(0,-34.641,20), rotation=(tau/6,0,0))
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 20
bpy.ops.object.light_add(type='SUN', rotation=(.48,-.54,-.25))
sun = bpy.context.object.data
sun.angle = .055
sun.energy = 2.25
# A vertex-tinted fill preserves silhouettes in the shade without glossy highlights.
bs = g.bsdf.inputs
bs['Specular IOR Level'].default_value = 0
g.mat.node_tree.links.new(g.tint.outputs['Color'],bs['Emission Color'])
bs['Emission Strength'].default_value = .52

# The sky is luminous. Islands and planets cannot cast shadows on it.
sky_mat=g.mat.copy()
nodes=sky_mat.node_tree.nodes
emit=nodes.new("ShaderNodeEmission")
sky_mat.node_tree.links.new(next(n for n in nodes if n.type=='VERTEX_COLOR').outputs[0],emit.inputs[0])
sky_mat.node_tree.links.new(emit.outputs[0],nodes.get("Material Output").inputs[0])

def gradient(stops):
    for (y,a),(end,b) in zip(stops,stops[1:]):
        k=len(g.verts)
        for x,v,c in [(-11,y,a),(11,y,a),(11,end,b),(-11,end,b)]:
            g.add((x,v,-.04),c)
        g.faces.append((k,k+1,k+2,k+3))

def lantern(x,y,z,r):
    cyl(x,y,z-r*1.5,.14*r,r*.55,gold)
    cyl(x,y,z-r,.5*r,2*r,'91372f')
    orb(x,y,z,r,pick(['ff7131','ff452b','ffbe36']),ht=1.08,n=12)
    cyl(x,y,z-r*.1,r*1.01,r*.18,'ffdc67')

def lakeside(town):
    gradient([(-14,'102439'),(-5,'245472'),(5,'357f94'),(14,'806d9c')] if town
             else [(-14,'354478'),(-4,'4f83af'),(6,'9ed6db'),(14,'dbacec')])
    for i in range(440):
        x,y=rand(-10,10),rand(-13,9)
        pool(x,y,0,rand(.045,.36),rand(.01,.035),pick(['649bb5','31647f'] if town else ['a4d9ef','729cbe']))
    for i in range(-9,10):
        x=i*1.24
        orb(x,10.8,0,rand(1.45,2.7),pick(['334260','485383'] if town else ['736592','6b84aa']))
        for j in range(1 if town else 3):
            basis(x+rand(-.6,.6),rand(8.8,9.6),0,rand(1.1,2.2))
            if town: house('hoian',3)
            else: tree(0,0,1)
    basis(0,0)
    for i in range(-6,7):
        x=i*1.82
        y=7.2+.52*cos(i*1.7)
        pool(x,y,.04,2,1.65,'855650' if town else '478877')
        basis(x,y,.06,rand(1.65,2.09),rand(-.32,.32))
        if town or i%2==0:
            house('hoian' if town else 'dalat',pick([1,2,3]))
        basis(x+.91,y-.6,.08,rand(.9,1.6))
        tree(0,0,1,'round' if town else 'pine')
        basis(0,0)
        if town:
            for j in range(12):
                pool(x+rand(-.19,.19),y-1.75-j*.167,.021,rand(.04,.33),.045,pick([gold,'fc8141','ffdb93']))
    if town:
        for i in range(-4,4):
            for j in range(12):
                def pt(t):
                    return ((i+t)*3,5.13,1.15+2.1*(t-.5)**2)
                beam(pt(j/12),pt((j+1)/12),.022,'4d2636')
                if j%2: lantern(*pt(j/12),.132)
        for x,y,a in [(-9,1,-.86),(-6,-11,.28),(8,-7,.65),(4,1,.12)]:
            basis(x,y,.05,1.2,a)
            lathe(0,0,0,[(0,.74),(.24,1.15),(.28,1.16)],'ba5940',16,.3)
            pool(0,0,.29,1.06,.28,'633244')
            for j in range(4):
                lantern(.43*j-.66,0,.46,.169)
            basis(0,0)
    else:
        for i in range(28):
            x,y=pick([-1,1])*rand(8.4,10.4),rand(-12,3)
            pool(x,y,.04,1.44,1.5,'33746b')
            basis(x,y,.06,rand(.95,2.5))
            tree(0,0,1)
            basis(0,0)
            for j in range(8):
                orb(x+rand(-.87,.87),y-.8+rand(-.35,.35),.15,.16,pick(['f8abcc','a58be2','dfbfff']))

def dragon():
    gradient([(-14,'49699d'),(-4,'50a8c5'),(7,'9cdedd'),(14,'4084ce')])
    for i in range(46):
        x,y=rand(-11,11),rand(-13,12)
        for j in range(6):
            orb(x+rand(-1.4,1.4),y+rand(-.6,.6),.13,rand(.4,1.1),'deefff',ht=.54)
    for x,y,s in [(-8,5,1.23),(-4,7,.71),(1,6,.95),(5,7,.62),(9,3,1.36),(-9,-6,.86),(7,-11,1.1)]:
        basis(x,y,1.7,s)
        lathe(0,0,0,[(-2,.15),(-1.2,1),(-.25,1.62),(0,1.51)],'416278',9)
        cyl(0,0,-.16,1.61,.21,'64b477')
        for j in range(5):
            cyl(.13*j-.24,-1.54,-2.6,.083,2.66,pick(['52ddec','a0ffff','43b7e4']))
        pool(0,-.84,.074,.59,.84,'60dbed')
        for j in range(13):
            a=j*tau/13
            if sin(a)<-.91: continue
            x,y=1.32*cos(a),1.32*sin(a)
            orb(x,y,-.34,.36,'407283',ht=rand(1.4,2.75))
            orb(x,y,.08,.34,pick(['5cb675','9bd977','3a9679']),ht=.59)
        house('dragon',pick([1,2,3]))
        for sign in [-1,1]:
            tree(sign,0,.84,'round',.06)
    basis(0,0)

def space():
    gradient([(-14,'191134'),(-5,'362b79'),(2,'532a86'),(8,'203165'),(14,'101332')])
    for i in range(650):
        x,y=rand(-10,10),rand(-13,13)
        r=rand(.008,.037)
        pool(x,y,0,r,2*r,pick(['fffbc9','cd99ff','8ccfff']))
        if i%16==0:
            beam((x-.13,y,.04),(x+.13,y,.04),.012,ivory)
            beam((x,y-.32,.04),(x,y+.32,.04),.014,ivory)
    for x,y,r,c in [(-7,3.6,1.76,'ff905d'),(8,-9,2.32,'497ee7'),(2,5.9,.78,'f171bc'),(-9,-9,.63,'70e3e1')]:
        basis(x,y,2.4,r)
        lathe(0,0,0,[(sin(t*tau/48),cos(t*tau/48)) for t in range(-11,12)],c,48)
        for radius,width,col in [(1.45,.17,'ffd290'),(1.56,.04,'ff83bd'),(1.72,.03,'e7e6ff')]:
            ring(0,0,0,radius,width,col,88)
    for x,y,s in [(-9,-3,1.7),(-2,5,1.55),(7,4,2.2),(5,-12,1.7)]:
        basis(x,y,1,s)
        house('space',2)
        ring(0,0,0,.82,.025,'7eefff',64)
    basis(0,0)

maps = {'hoian':lambda:lakeside(True),'dalat':lambda:lakeside(False),'dragon':dragon,'space':space}
for name,draw in maps.items():
    if set(args).intersection(maps) and name not in args: continue
    random.seed(name)
    draw()
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(g.verts,[],g.faces)
    assert not mesh.validate()
    mesh.update()
    tint=mesh.color_attributes.new(name='Palette',type='BYTE_COLOR',domain='POINT')
    tint.data.foreach_set('color_srgb',g.colors)
    mesh.materials.append(g.mat)
    mesh.materials.append(sky_mat)
    for i in range(4 if name=='space' else 3):
        mesh.polygons[i].material_index=1
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    print(name,len(mesh.polygons),'faces',flush=True)
    if not draft:
        scene.render.filepath='//'+name+'.webp'
        bpy.ops.wm.save_as_mainfile(filepath=str(g.ROOT/'.deploy'/('vista-'+name+'.blend')),compress=True)
    scene.render.filepath=str((g.ROOT/'test-results' if draft else out)/(name+'.webp'))
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(mesh)
    g.verts.clear()
    g.faces.clear()
    g.colors.clear()
