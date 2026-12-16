"""blender -b --factory-startup --python-exit-code 1 --python blender/tile_art.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from landscape import (bpy, Matrix, Vector, random, pi, sin, cos, ROOT, mat,
    verts, faces, colors, basis, orb, beam, lathe, box, cyl, tree, house, ring,
    gold, ivory, lemon, leaf, brick, violet, sky, rose, teal, lilac, wood, jade)

# Same geometry, palette and camera direction as the playable miniatures.
red, blue, green = 'ff314c', '3583ff', '84df31'
random.seed(37)
def island(water=False):
    lathe(0,0,0,[(0,.49),(.09,.64),(.16,.64),(.2,.6)],blue if water else wood,32,.8)
    lathe(0,0,.16,[(0,.62),(.06,.64),(.1,.58)],'20d6ec' if water else green,32,.8)

def petals(x,y,z,r,c):
    for k in range(7):
        a=2*pi*k/7
        orb(x+r*.65*cos(a),y,z+r*.65*sin(a),r*.45,c,n=14)
    orb(x,y-.07,z,r*.55,gold if c!=gold else brick,n=16)

def make(i):
    if i<9:
        style=['dalat','hoian','dragon'][i//3]
        island()
        tree(-.45,.09,.52,'pine',.23)
        tree(.43,.08,.42,'banyan',.23)
        basis(0,0,.24,.94,-.28)
        house(style,i%3+1)
    elif i==9:
        for x,z,s in [(-.34,.31,.53),(.25,.37,.73),(-.12,.38,.88)]:
            basis(x,x*.76,z,s,.18)
            lathe(0,0,0,[(-.4,.06),(-.17,.31),(.12,.42),(.28,.37),(.36,.2)],red,22)
            for k in range(6):
                a=k*pi/3
                beam((0,0,.4),(.39*cos(a),.39*sin(a),.29),.068,leaf)
                for j,r in enumerate([.25,.36,.414]):
                    t=a+j*.45
                    orb(r*cos(t),r*sin(t),-.22+j*.16,.034,lemon,ht=1.42)
            cyl(0,0,.39,.041,.18,jade)
    elif i in (10,11,12):
        island()
        for x,y,z,r in [(-.31,.11,.57,.27),(.32,.16,.52,.23),(0,-.18,.72,.33)]:
            beam((x,y,.25),(x,y,z),.038,jade)
            petals(x,y,z,r,[red,lemon,'ff76c3'][i-10])
    elif i in (13,14,15):
        island()
        for x,y,h in [(-.32,.04,.53),(.28,.12,.72)]:
            lathe(x,y,.24,[(0,.37),(.11,.36),(h,.043)],teal if i!=15 else violet,10)
            lathe(x,y,.24+h*.63,[(0,.19),(.33*h,.05),(.42*h,.01)],ivory,10)
        if i==14:
            orb(0,-.31,.32,.23,'271d46')
            for k in range(3):
                cyl(.29-k*.12,-.36,.24,.085,.12+k*.047,gold)
        else:
            tree(-.14,-.25,.53,'pine',.21)
            tree(.31,-.22,.32,'pine',.22)
    elif i==16:
        island()
        for x,y,s in [(-.32,.12,.62),(.27,.19,.72),(.03,-.15,.87)]:
            tree(x,y,s,'pine',.21)
    elif i==17:
        island(True)
        for x in (-.4,.35):
            orb(x,.11,.46,.22,teal,ht=1.38)
            tree(x,.12,.4,'pine',.66)
        box(0,.14,.22,.6,.31,.59,'4689a7')
        for k in range(7):
            x=(k-3)*.077
            beam((x,-.04,.84),(x,-.23,.26),.055,sky if k%3 else ivory)
            orb(x,-.28,.3,.082,ivory)
    elif i in (18,19):
        island(True)
        lathe(0,0,.25,[(0,.36),(.17,.62),(.22,.61)],brick,18,.38)
        beam((0,0,.4),(0,0,1.15),.025,wood)
        for j in range(14):
            w=(14-j)*.03
            box(w/2+.035,0,.49+j*.043,w,.066,.046,ivory if i==18 else red)
            box(-w/2-.035,0,.49+j*.035,w,.067,.042,gold)
        orb(0,0,1.15,.056,red)
    elif i==20:
        island(True)
        for j in range(9):
            a=2*pi*j/9
            beam((0,0,.37),(.46*cos(a),.46*sin(a),.66),.143,rose,12)
        orb(0,0,.68,.21,lemon)
    elif i==21:
        for x,z,r in [(-.32,.41,.2),(.3,.45,.22),(0,.65,.34)]:
            orb(x,x*.65,z,r,red if x<=0 else gold,ht=1.18,n=20)
            for a in [-1,1]:
                cyl(x,x*.65,z+r*a,r*.56,.062,gold)
            cyl(x,x*.65,z-r*1.67,.048,r*.7,brick)
            for j in range(4):
                t=(j+1)*pi/5
                orb(x+r*cos(t),x*.65-r*sin(t),z,.022,lemon,ht=6)
    elif i==22:
        island(True)
        for j in range(11):
            x=(j-5)*.103
            z=.49-x*x*.8
            box(x,0,z,.11,.45,.09,brick)
            cyl(x,-.21,z,.031,.19,red)
            orb(x,-.21,z+.19,.036,gold)
            if j: beam((x,-.21,z+.14),(x-.103,-.21,.63-(x-.103)**2*.8),.03,red)
        for x in (-.46,.46): tree(x,.2,.41,'banyan',.25)
    elif i==23:
        for x,y,s in [(-.32,.06,.72),(.22,0,1)]:
            basis(x,y,0,s)
            lathe(0,0,0,[(0,.2),(.08,.2),(.38,.36),(.59,.28),(.68,.13),(.81,.18)],ivory,24)
            for z,r in [(.15,.25),(.36,.366),(.76,.18)]:cyl(0,0,z,r,.047,blue,24)
    elif i in (24,25,26):
        basis(0,0,0,1,-.16)
        house('space',i-23)
    elif i in (27,28,29,30,31,32):
        orb(0,0,0,.43,[rose,sky,'22102c',violet,gold,red][i-27],n=32)
        if i in (27,28,29,30):
            for j in range(4):
                ring(0,0,0,.56+.045*j,.045,[lemon,gold,ivory,rose][j],56)
        elif i==31:
            for k in range(10):
                a=pi*k/5
                beam((.46*cos(a),0,.46*sin(a)),(.56*cos(a),0,.56*sin(a)),.057,gold)
        else:
            lathe(0,0,0,[(0,.35),(.61,.18),(.93,.018)],gold)
    elif i==33:
        lathe(0,0,0,[(0,.18),(.3,.29),(.69,.25),(.94,.08)],ivory,20)
        lathe(0,0,.7,[(0,.254),(.19,.15),(.36,.016)],red,20)
        orb(0,-.24,.5,.143,blue)
        for x in (-.28,.28): orb(x,0,.18,.116,red,ht=2.1)
        lathe(0,0,-.4,[(0,.01),(.43,.16)],gold)
    elif i==34:
        island()
        for x in [-.34,.34]:
            cyl(x,0,.25,.068,.84,brick)
            cyl(x,0,1,.093,.125,gold)
        box(0,0,.93,1.14,.166,.13,red)
        box(0,0,.73,.98,.12,.08,gold)
        orb(0,-.08,.82,.125,teal)
    else:
        island()
        box(0,0,.25,.89,.51,.51,lemon)
        for j in range(7):
            x=(j-3)*.143
            c=red if j%2==0 else ivory
            beam((x,.24,.83),(x,-.35,.67),.09,c,10)
            orb(x,-.35,.67,.086,c)
        box(0,-.26,.31,.67,.06,.27,wood)
        for j in range(5):orb((j-2)*.133,-.36,.36,.078,[leaf,red,gold][j%3])

def add_icon(i):
    basis(0,0)
    make(i)
    rot=Matrix.Rotation(-1.11,3,'X') @ Matrix.Rotation(.13,3,'Z')
    if i in (27,28,29,30,32,33):
        rot=Matrix.Rotation(.43,3,'Z') @ rot
    points=[rot@Vector(p) for p in verts]
    lo=Vector([min(p[j] for p in points) for j in range(3)])
    hi=Vector([max(p[j] for p in points) for j in range(3)])
    offset=Vector((i%6-2.5,2.5-i//6,0))
    pos=[(p-(lo+hi)*.5)*(.956/max((hi-lo)[:2]))+offset for p in points]
    mesh=bpy.data.meshes.new(str(i))
    mesh.from_pydata(pos,[],faces)
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    mesh.set_sharp_from_angle(angle=.91)
    attr=mesh.color_attributes.new(name='Palette',type='BYTE_COLOR',domain='POINT')
    attr.data.foreach_set('color_srgb',colors)
    mesh.materials.append(mat)
    bpy.context.collection.objects.link(bpy.data.objects.new(str(i),mesh))
    verts.clear(); faces.clear(); colors.clear()

for i in range(36):add_icon(i)
scene=bpy.context.scene
scene.world=bpy.data.worlds.new('Softbox')
scene.world.color=(.77,.81,.94)
for direction,strength,color in [((-3,-1,5),2.55,(1,.88,.73)),((1,4,1),3,(1,.93,.85))]:
    bpy.ops.object.light_add(type='SUN')
    light=bpy.context.object
    light.rotation_euler=Vector(direction).to_track_quat('Z','Y').to_euler()
    light.data.energy=strength
    light.data.color=color
    light.data.angle=.32
    light.data.use_shadow=False
bpy.ops.object.camera_add(location=(0,0,10))
scene.camera=bpy.context.object
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=6
scene.render.engine='CYCLES'
scene.cycles.samples=6
scene.cycles.max_bounces=2
scene.cycles.use_denoising=True
scene.view_settings.view_transform='Standard'
scene.render.resolution_x=scene.render.resolution_y=1536
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.color_mode='RGBA'
scene.render.image_settings.quality=96
scene.render.filepath=str(ROOT/'public/art/landmarks.webp')
bpy.ops.render.render(write_still=True)
