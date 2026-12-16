"""Original miniature scenery. Run with Blender --background --factory-startup --python-exit-code 1 --python blender/landscape.py.
All geometry uses metres, local Z up and local -Y forward. One vertex-tinted mesh per export.
"""
from pathlib import Path
import bpy, math, random, struct, json
from math import pi, cos, sin
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'models'
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
mat = bpy.data.materials.new('Porcelain | vertex tint')
mat.use_nodes = True
bsdf = mat.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Roughness'].default_value = .48
tint = mat.node_tree.nodes.new('ShaderNodeVertexColor')
tint.layer_name='Palette'
mat.node_tree.links.new(tint.outputs['Color'],bsdf.inputs['Base Color'])
verts, faces, colors = [], [], []
T = Matrix.Identity(4)
tau=2*pi
rand=random.uniform
pick=random.choice
ivory='fff1cf'; gold='f8b148'; lemon='ffe57d'; wood='99573e'; teal='207981'
navy='324367'; sky='80e8f4'; violet='7957af'; rose='f37ab2'; mint='89e9bc'
cream='ffdbad'; jade='119379'; brick='d96341'; lilac='bc96f6'; leaf='5aaf6a'

def basis(x,y,z=0,s=1,a=0):
    global T
    T=Matrix.Translation((x,y,z)) @ Matrix.Rotation(a,4,'Z') @ Matrix.Scale(s,4)

def add(p,c,factor=1):
    verts.append(tuple(T @ Vector(p)))
    colors.extend([min(1,int(c[i:i+2],16)/255*factor) for i in (0,2,4)]+[1])

def layers(rows,c):
    k=len(verts)
    n=len(rows[0])
    for j,row in enumerate(rows):
        for p in row: add(p,c, .69+.35*j/(len(rows)-1))
        if j:
            for i in range(n):
                a=k+i; b=k+(i+1)%n
                faces.append((a,b,b+n,a+n))
            k+=n
    faces.append(tuple(reversed(range(k-(len(rows)-1)*n,k-(len(rows)-2)*n))))
    faces.append(tuple(range(k,k+n)))

def box(x,y,z,w,d,h,c,b=.02):
    b=min(w*.25,d*.25,h*.4,b)
    def row(z,t):
        u=w*.5-t; v=d*.5-t; q=b*.65
        return [(x+i,y+j,z) for i,j in [(-u+q,-v),(u-q,-v),(u,-v+q),(u,v-q),(u-q,v),(-u+q,v),(-u,v-q),(-u,-v+q)]]
    layers([row(z,b*.5),row(z+b,0),row(z+h-b,0),row(z+h,b*.65)],c)

def lathe(x,y,z,profile,c,n=12,ratio=1):
    layers([[(x+r*cos(tau*i/n),y+r*ratio*sin(tau*i/n),z+dz) for i in range(n)] for dz,r in profile],c)

def cyl(x,y,z,r,h,c,n=12):
    b=min(.015,h*.25,r*.2)
    lathe(x,y,z,[(0,r-b),(b,r),(h-b,r),(h,r-b)],c,n)

def orb(x,y,z,r,c,ratio=1,ht=1,n=8):
    lathe(x,y,z,[(r*ht*a,r*b) for a,b in [(-.94,.31),(-.47,.89),(.26,1),(.79,.61),(.98,.21)]],c,n,ratio)

def beam(a,b,r,c,n=6):
    a,b=Vector(a),Vector(b)
    normal=(b-a).normalized()
    u=normal.orthogonal().normalized()*r; v=normal.cross(u)
    layers([[p+cos(tau*i/n)*u+sin(tau*i/n)*v for i in range(n)] for p in (a,b)],c)

def ring(x,y,z,r,w,c,n=32):
    k=len(verts)
    for i in range(n):
        t=tau*i/n
        for a in [r-w,r]: add((x+a*cos(t),y+a*sin(t),z),c)
        j=k+i*2;l=k+((i+1)%n)*2
        faces.append((j,j+1,l+1,l))

def pool(x,y,z,r,d,c):
    lathe(x,y,z,[(0,r*.93),(.01,r)],c,32,d/r)

def tree(x,y,s,kind='pine',base=0):
    # Keep treetops inside the garden at the lowest camera elevation.
    if y>2.5:
        y=min(y,3.63)
        s=min(s,(4.48-y)/(1.5*1.3))
    pool(x,y,base+.01,.33*s,.29*s,'3c805a')
    cyl(x,y,base,.061*s,.61*s,wood,8)
    if kind=='pine':
        for i,c in enumerate(['154b56','166060','248478','52ad84','91ca89']):
            r=(.364-.044*i)*s
            # Scalloped boughs catch the key light as narrow mint edges.
            def tier(h,w):
                pts=[]
                for k in range(18):
                    a=k*tau/18+i*.34
                    d=w*r*(1-.19*(k%2))
                    pts.append((x+d*cos(a),y+d*sin(a),base+s*(.18+i*.21+h+.054*(k%2))))
                return pts
            layers([tier(0,.84),tier(.056,1),tier(.46,.05)],c)
            layers([tier(.055,1.01),tier(.095,.92)],'72c7a5')
    else:
        for u,v,w,r in [(-.17,.03,.62,.26),(.2,.01,.59,.21),(0,0,.82,.32)]:
            orb(x+u*s,y+v*s,base+w*s,r*s,pick(['458974','50b771','8ac255']),ht=1.08,n=10)

def flowers(x,y,r,flower):
    orb(x,y,.09,r,'25715c',ht=.65)
    orb(x,y,.09+r*.38,r*.86,flower,ht=.87)
    for j in range(13):
        a=2.4*j; d=r*.216*math.sqrt(j)
        u=x+d*cos(a); v=y+d*sin(a); z=.092+r*(1.23-.035*j)
        for k in range(4):
            ang=a+k*pi/2
            # Folded petals, one small fan each.
            idx=len(verts)
            add((u,v,z),flower,.75)
            for da,dist in [(-.72,.15),(-.3,.24),(.3,.24),(.72,.15)]:
                add((u+dist*r*cos(ang+da),v+dist*r*sin(ang+da),z+r*.14),flower,1.18)
            faces.append(tuple(range(idx,idx+5)))
        lathe(u,v,z,[(0,.06*r),(.13*r,.052*r)],lemon,4)

def rail(x,y,length,c):
    for z in [.15,.31]:
        beam((x,y,z),(x+length,y,z),.036,c)
    for k in range(6):
        u=x+length*k/5
        box(u,y,.01,.104,.104,.42,c)
        box(u,y,.41,.119,.119,.045,ivory)

def lamp(x,y,z):
    cyl(x,y,z,.052,.71,navy)
    cyl(x,y,z,.09,.16,wood)
    cyl(x,y,z+.62,.15,.06,gold)
    lathe(x,y,z+.68,[(0,.11),(.255,.147)],'ffed83',6)
    for j in range(6):
        t=j*tau/6
        beam((x+.11*cos(t),y+.11*sin(t),z+.68),(x+.15*cos(t),y+.15*sin(t),z+.94),.013,wood,4)
    lathe(x,y,z+.93,[(0,.19),(.045,.19),(.18,.023)],navy,6)
    orb(x,y,z+1.11,.045,gold)

def gable(z):
    # A steep slate roof, timber verge boards and a rose window.
    w,h=.397,.31
    def section(y):
        return [(-.313,y,z),(.313,y,z),(0,y,z+h-.046)]
    layers([section(.272),section(-.272)],'ffdeb7')
    for side in (-1,1):
        for j in range(5):
            u=j*.2
            x=side*w*u
            x1=side*w*(u+.226)
            top=z+h*(1-u)
            lower=top-h*.226
            def course(y):
                return [(x,y,top-.039),(x1,y,lower-.039),
                        (x1,y,lower+.011),(x,y,top)]
            layers([course(-.347*side),course(.347*side)],
                   ['6751a3','8369c4','755ab5','846bc9','654895'][j])
        beam((side*w,-.36,z),(0,-.36,z+h),.024,ivory)
        beam((side*w,-.355,z),(side*w,.355,z),.021,'61395f')
        beam((side*.24,-.279,z),(0,-.279,z+.21),.014,'884e48')
    beam((0,-.36,z+h),(0,.36,z+h),.024,'503566')
    for y,r,c in [(-.285,.095,'7b3f44'),(-.302,.077,ivory),(-.317,.062,lemon)]:
        beam((0,y,z+.098),(0,y-.018,z+.098),r,c,16)
    beam((-.063,-.338,z+.098),(.063,-.338,z+.098),.008,wood)
    beam((0,-.338,z+.035),(0,-.338,z+.16),.008,wood)
    box(.218,.116,z+.069,.094,.116,.201,brick)
    box(.218,.116,z+.253,.122,.133,.044,ivory)

def roof(z,w,d,h,c,style):
    if style=='dalat':
        gable(z)
        return
    if style=='hoian':
        # A continuous ridge and courses of rounded terracotta tiles.
        for sign in (-1,1):
            def panel(x):
                return [(x,0,z+h-.04),(x,sign*d,z-.022),
                        (x,sign*d,z+.025),(x,0,z+h)]
            layers([panel(w*sign),panel(-w*sign)],c)
            for j in range(-8,9):
                x=w*j/8
                beam((x,0,z+h),(x,sign*d,z+.025),.016,
                     ['f48c51','d25832','f49b5b'][j%3])
            beam((-w,sign*d,z),(w,sign*d,z),.022,'633038')
            for j in range(1,4):
                t=j/4
                beam((-w,t*sign*d,z+h*(1-t)+.032),(w,t*sign*d,z+h*(1-t)+.032),.006,'943c29',4)
        beam((-w,0,z+h),(w,0,z+h),.033,'593249')
        for side in (-1,1):
            beam((side*w,0,z+h),(side*w,0,z+h+.046),.03,gold)
        return
    # Layered jade eaves with gold upturned tips.
    def row(a,b,height,up):
        return [(a*i,b*j,height+(up if i*j else 0)) for i,j in
                [(-1,-1),(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0)]]
    lift=min(.09,h*.57)
    layers([row(w,d,z,lift),row(w,d,z+.03,lift),
            row(w*.53,d*.53,z+h*.42,.023),row(w*.16,d*.16,z+h,0)],c)
    for i in (-1,1):
        for j in (-1,1):
            tip=(w*i,d*j,z+lift+.02)
            bend=(w*.53*i,d*.53*j,z+h*.42+.025)
            beam(tip,bend,.016,gold)
            beam(bend,(w*.16*i,d*.16*j,z+h),.014,gold)
            beam(tip,(0,d*j,z+.011),.016,gold)
            beam(tip,(w*i,0,z+.011),.016,gold)
            beam(tip,(i*w*1.08,j*d,z+lift+.099),.019,gold)
            if h>.16:
                beam(tip,(w*i,d*j,z-.048),.006,lemon,4)
                orb(w*i,d*j,z-.057,.027,'ff7350',ht=1.6)
    for i in range(-4,5):
        x=w*i/5
        beam((x,-d,z+.03+lift*abs(i)/5),(x*.53,-d*.53,z+h*.42+.024),.009,'48dec0',4)

def doorway(z,trim,style):
    # Nested extrusions create a shadow reveal around the painted arch.
    for y,r,c in [(-.284,.089,trim),(-.303,.073,ivory),(-.317,.061,'135668')]:
        def arch(t):
            return [(-r,t,z),(r,t,z)]+[(r*cos(pi*j/10),t,z+.123+r*sin(pi*j/10)) for j in range(11)]
        layers([arch(y),arch(y-.021)],c)
    orb(.035,-.34,z+.069,.01,gold)
    box(0,-.34,z-.033,.221,.126,.04,cream)
    if style=='hoian':
        for k in range(-3,4):
            x=k*.048
            beam((x,-.292,z+.221),(x,-.399,z+.183),.026,ivory if k%2 else brick,8)
            orb(x,-.4,z+.178,.026,ivory if k%2 else brick,ht=1.4)

def balcony(z,trim):
    box(0,-.321,z,.41,.14,.025,trim)
    for j in range(-3,4):
        x=j*.061
        beam((x,-.389,z+.02),(x,-.389,z+.092),.009,cream,4)
    beam((-.2,-.389,z+.092),(.2,-.389,z+.092),.016,gold)

def house(style,level):
    if style=='space':
        cyl(0,0,0,.395,.11,navy)
        cyl(0,0,.09,.365,.05,sky)
        for i in range(level):
            z=.14+i*.19
            cyl(0,0,z,.295,.16,'455399')
            for j in range(9):
                t=tau*j/9
                orb(.299*cos(t),.299*sin(t),z+.08,.037,lemon if j%3==1 else sky,ht=1.3)
            cyl(0,0,z+.14,.34,.06,ivory)
        z+=.18
        orb(0,0,z,.26,'76d7ff',ht=.88,n=16)
        for i in range(4):
            a=tau*i/4
            for j in range(5):
                def rib(t):
                    return (.264*cos(a)*cos(t),.264*sin(a)*cos(t),z+.235*sin(t))
                beam(rib(j*pi/10),rib((j+1)*pi/10),.011,ivory,4)
        ring(0,0,z+.035,.401,.033,'fe85df')
        for side in (-1,1):
            beam((side*.27,0,.11),(side*.392,0,.27),.031,ivory)
            lathe(side*.382,0,.19,[(0,.05),(.071,.066),(.18,.06),(.25,.018)],violet,8)
            cyl(side*.382,0,.22,.071,.033,sky,8)
            orb(side*.382,0,.435,.03,rose)
        cyl(0,0,z+.17,.085,.07,violet)
        cyl(0,0,z+.24,.018,.105,ivory)
        orb(0,0,z+.35,.037,rose)
        return
    facade,top,trim={'dalat':(ivory,'8466b4','704263'),'hoian':('ffbd43','a74235',wood),'dragon':('f2d99b','117a73','91463a')}[style]
    box(0,0,0,.76,.68,.09,trim)
    for i in range(level):
        z=.09+i*.235
        box(0,0,z,.634,.552,.24,facade)
        for side in [-1,1]:
            x=.205*side
            box(x,-.279,z+.039,.12,.026,.15,trim,.008)
            box(x,-.296,z+.067,.087,.016,.104,lemon,.006)
            beam((x,-.306,z+.067),(x,-.306,z+.171),.007,wood,4)
            beam((x-.05,-.306,z+.13),(x+.05,-.306,z+.13),.006,wood,4)
            box(x,-.315,z+.038,.156,.052,.026,brick)
            for k in [-1,0,1]:
                orb(x+k*.045,-.33,z+.075,.024,rose if k else leaf,n=5)
            box(.318*side,0,z+.065,.026,.218,.115,teal)
            box(.32*side,-.27,z,.038,.043,.24,trim)
        if i==0:
            doorway(z,trim,style)
        else:
            box(0,-.279,z,.155,.048,.204,trim)
            box(0,-.305,z+.034,.111,.012,.146,lemon)
            beam((0,-.318,z+.032),(0,-.318,z+.18),.009,wood)
            balcony(z,trim)
        if i<level-1:
            if style=='dragon':roof(z+.194,.405,.37,.1,top,style)
            else:box(0,0,z+.21,.72,.66,.044,top)
    roof(z+.22,.405,.367,.24,top,style)
    if style=='dragon':
        cyl(0,0,z+.445,.069,.064,wood)
        lathe(0,0,z+.48,[(0,.074),(.075,.041),(.14,.005)],gold)
        orb(0,0,z+.54,.042,mint)
    if style=='hoian':
        for side in [-1,1]:
            x=side*.282
            for j in range(level):
                t=.239+j*.235
                cyl(x,-.345,t-.103,.013,.211,gold,6)
                orb(x,-.345,t,.063,'fa3029',ht=1.17)
                cyl(x,-.345,t-.012,.065,.019,'ffbe39',8)

def district(style):
    for i in ([0,2,4] if style=='dalat' else range(5)):
        x=(i-2)*1.45; y=2.62+.23*(i%2)
        pool(x,y,.057,.83,.64,'6e8b61' if style!='hoian' else 'ad8057')
        basis(x,y,.07,[1.36,1.23,1.63,1.34,1.5][i],.16*(i-2))
        house(style,[2,1,2,1,2][i])
        basis(0,0)

def dalat():
    box(0,0,-.26,8.72,8.72,.26,'70b88a',.1)
    for i in range(100):
        x=rand(-3.7,3.7);y=rand(-3.8,3.8)
        pool(x,y,.00002*i,.57,.38,pick(['80c68c','85ca84','77bd86','64ac85']))
    # Winding sandstone trail and reflecting pond.
    for j in range(26):
        y=j*.315-3.96
        x=.72*sin(y*1.4)
        pool(x,y,.014,.51,.38,'d8ba8e')
        pool(x-.12,y,.027,.24,.14,cream)
        pool(x+.23,y+.09,.028,.09,.089,ivory)
    pool(-1.83,.42,.008,1.12,.86,'5da9aa')
    pool(-1.83,.42,.021,.97,.71,'78dcd6')
    for j in range(6):
        pool(-2.41+j*.21,.5+.29*cos(j),.034,.091,.076,'59ae80')
    for i in range(15):
        tree(-3.84+i*.55,3.92,rand(.67,1.17))
    for side in (-1,1):
        for y in [-3.81,-2.93,-1.94,-.6,.33,1.24,2.18,3.14]:
            tree(side*3.92,y,rand(.6,1.04))
        for y in [-3.4,-1.5,1.5,2.6]:
            for j in range(3):
                flowers(side*(3.31+.1*(j%2)),y+(j-1)*.42,.26,pick([lilac,'83aeff','e3aff4']))
    district('dalat')
    for side in [-1,1]:
        for j in range(3):
            tree(side*(1.14+.35*j),3.04+.22*(j%2),[1.06,1.38,.88][j])
            flowers(side*(1.06+.46*j),2.5,.29,['9876ef','99bcff','fcb1f3'][j])
        rail(side*3.63,1.97,-side*2.68,wood)
        rail(side*3.32,-3.77,-side*2.19,wood)
        lamp(side*2.94,1.81,.012)
        lamp(side*3.22,-2.29,.012)
        for i in range(28):
            x=side*rand(2.79,3.51);y=rand(-2.18,1.93)
            for j in range(3):
                beam((x,y,.015),(x+.072*(j-1),y,rand(.14,.29)),.017,leaf,4)
            orb(x,y,.235,.047,pick([ivory,lemon,lilac]),n=5)
    # Glasshouse, mullions, roof ridge.
    basis(-2.49,-3.02,.02,1.2,-.26)
    box(0,0,0,1.05,.83,.41,'8ddad8')
    for x in [-.54,-.27,0,.27,.54]:
        for s in [-1,1]:
            beam((x,s*.42,0),(x,s*.42,.43),.022,ivory)
            beam((x,s*.42,.43),(x,0,.71),.025,ivory)
    beam((-.54,0,.71),(.54,0,.71),.028,ivory)
    for s in [-1,1]:
        layers([[(-.53,s*.41,.41),(.53,s*.41,.41),(.53,0,.68),(-.53,0,.68)],[(-.53,s*.41,.42),(.53,s*.41,.42),(.53,0,.69),(-.53,0,.69)]],'a2eaf0')
    basis(0,0)
    for k in range(3):
        y=-3.68+.34*k
        box(2.38,y,.02,1.55,.29,.08,wood)
        for j in range(7):
            x=1.71+j*.22
            orb(x,y,.13,.113,'48884a')
            orb(x+.05,y-.04,.203,.076,'fb3e56',ht=1.27)
            orb(x+.05,y-.04,.29,.045,leaf,ht=.5)
    for j in range(11):
        flowers(-3.18+j*.62,-4,.2,pick([rose,lilac,ivory]))
    for j in range(60):
        x=rand(-3,3);y=rand(-2.3,2.2)
        if abs(x-.72*sin(y*1.4))>.62 and (x+1.83)**2+(y-.42)**2>1.3:
            orb(x,y,.03,.043,pick([lemon,ivory,lilac]),ht=.72,n=6)

def export(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
    mesh.set_sharp_from_angle(angle=math.radians(53))
    attr=mesh.color_attributes.new(name='Palette',type='BYTE_COLOR',domain='POINT')
    attr.data.foreach_set('color_srgb',colors)
    mesh.materials.append(mat)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    path=OUT/(name+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_animations=False)
    data=path.read_bytes()
    doc=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
    primitive=doc['meshes'][0]['primitives'][0]
    assert 'COLOR_0' in primitive['attributes'] and doc['materials']
    pos=doc['accessors'][primitive['attributes']['POSITION']]
    assert max(abs(pos[k][i]) for k in ('min','max') for i in (0,2)) < 4.361, pos
    print('Verified',name,len(data),'bytes',doc['accessors'][primitive['indices']]['count']//3,'triangles', flush=True)
    verts.clear();faces.clear();colors.clear()
    return obj

def build(style,fn,idx):
    random.seed(98+idx)
    basis(0,0)
    fn()
    scene=export(style)
    scene.location.x=idx*10
    for n in range(1,4):
        basis(0,0)
        house(style,n)
        obj=export(style+'-house'+str(n))
        obj.location=(idx*10+n-2,-5.5,0)


def space():
    box(0,0,-.24,8.72,8.72,.24,'292357',.1)
    for x in range(-4,5):
        for y in range(-4,5):
            box(x*.955,y*.955,.004,.94,.94,.026,pick(['3b3677','433877','3c3270']))
    for i,c in enumerate(['523fa0','423385','313763','433890']):
        cyl(0,0,.035+i*.012,4.2-.82*i,.02,c,64)
        ring(0,0,.062+i*.012,4.14-.82*i,.033,sky if i%2==0 else rose,96)
    for j in range(20):
        a=j*tau/20
        basis(3.97*cos(a),3.97*sin(a),.06,1,a)
        box(0,0,0,.13,.47,.028,pick([lilac,sky,lemon]))
        for i in range(5):
            box(-.37,i*.21-.42,.011,.26 if i%2==0 else .14,.046,.027,lilac if i%2==0 else sky)
        box(-.98,0,.044,.26,.26,.046,navy)
        ring(-.98,0,.094,.116,.024,rose)
        cyl(-.98,0,.095,.044,.032,sky)
        for s in [-1,1]:
            beam((-.92,s*.15,.044),(-.81,s*.34,.044),.016,sky)
            beam((-.81,s*.34,.044),(-.81,s*.44,.044),.016,sky)
    basis(0,0)
    for s in [-1,1]:
        for t in [-1,1]:
            x=s*3.47;y=2.83 if t>0 else -3.45
            basis(x,y,.04,1.28 if t>0 else 1.56)
            house('space',1 if t<0 else 3)
    basis(0,0)
    for x,y,r,c in [(-2.19,2.69,.43,'f29364'),(2.45,2.45,.29,'76b7ff'),(0,2.49,.67,'b874f2'),(3.55,-.48,.35,'ff6896'),(-3.62,.31,.32,sky)]:
        cyl(x,y,.07,r*.7,.092,navy)
        orb(x,y,r+.29,r,c,n=20)
        for i in range(2):
            ring(x,y,r+.29+i*.019,r*(1.6+i*.18),.052,lemon if i else sky,48)
        orb(x+r*1.67,y+.07,r+.32,r*.15,ivory)
        for k in range(6):
            a=tau*k/6
            u=x+r*.62*cos(a);v=y+r*.62*sin(a)
            orb(u,v,r*1.763+.29,.12*r,c,ht=.81)
            orb(u,v,r*1.86+.29,.053*r,ivory,ht=.42)
    for i in range(80):
        x=rand(-4.2,4.2);y=rand(-4.2,4.2)
        r=rand(.012,.044)
        orb(x,y,.104,r,pick([lemon,lilac,sky]),n=5)
    for k in range(3):
        x=(k-1)*1.7
        cyl(x,-3.66,.04,.342,.07,navy)
        ring(x,-3.66,.118,.324,.029,rose)
        lathe(x,-3.66,.12,[(0,.15),(.16,.09),(.23,.16),(.254,.22),(.37,.06)],ivory)
        orb(x,-3.66,.52,.123,sky)

def hoian():
    box(0,0,-.22,8.72,8.72,.21,'155483',.09)
    for side in [-1,1]:
        box(0,side*2.61,-.103,8.72,3.49,.143,'cfa37c')
        box(0,side*.91,.02,8.7,.13,.077,'886652')
        for i in range(17):
            for j in range(4):
                box((i-8)*.507,side*(1.18+j*.77),.035,.494,.373,.028,pick(['e6ae72','e8bb8b','eccb94']))
        for x in [-3,-1.5,0,1.5,3]:
            cyl(x,side*.95,.055,.046,.19,wood)
            orb(x,side*.95,.257,.051,lemon)
    district('hoian')
    for s in [-1,1]:
        lamp(s*3.99,1.23,.08)
        lamp(s*3.99,-1.41,.08)
        for i in range(8):
            u=s*(.4+.49*i)
            for j in range(5):
                box(u+rand(-.1,.1),s*(.78-.127*j),.009,.26-j*.04,.032,.012,pick([gold,'fc8364','56bdd8']))
    for x in [2.84,3.54]:
        for i in range(7):
            a=i*tau/7
            orb(x+.13*cos(a),.13*sin(a),.069,.079,rose,ht=1.31)
        cyl(x,0,.055,.094,.16,lemon)
        orb(x,0,.257,.045,gold,ht=1.54)
    for x in [-3.82,-2.23,-.76,.76,2.23,3.82]:
        tree(x,3.61,1.12,'banyan',.056)
        for j in range(3):
            flowers(x,2.55+j*.29,.213,pick([rose,'ec4987','fa5d63']))
    for side in [-1,1]:
        x=side*3
        cyl(x,2.1,.03,.048,1.154,wood)
        orb(x,2.1,1.2,.075,gold)
    beam((-3,2.1,1.1),(3,2.1,1.1),.022,wood)
    for j in range(11):
        y=(j-5)*.204
        z=.128+.273*(1-y*y)
        box(-3.55,y,z,.91,.20,.066,brick)
        for x in (-3.94,-3.16):
            cyl(x,y,z,.032,.234,wood)
            if j>0:beam((x,y,z+.228),(x,y-.204,prev+.228),.035,brick)
        prev=z
    for i in range(48):
        x=rand(-2.96,4.15);y=rand(-.81,.81)
        box(x,y,-.009,.14,.023,.013,pick([sky,'88b6c9',ivory]))
    for x in [-2.81,3.36]:
        basis(x,-3.13,.061,1.72,-.18)
        house('hoian',1)
    basis(0,0)
    for x in [-3.84,-2.04,2.54,3.98]:
        tree(x,-3.4,.85,'banyan',.06)
        flowers(x,-2.77,.24,rose)
    for j in range(14):
        x=-3.25+j*.5
        cyl(x,-4,.064,.024,.24,wood)
        orb(x,-4,.4,.1,'ee3827',ht=1.34)
        cyl(x,-4,.53,.05,.046,lemon)
        ring(x,-4,.436,.106,.027,lemon,12)
    beam((-3.25,-4,.31),(3.25,-4,.31),.017,wood)

def dragon():
    box(0,0,-.23,8.72,8.72,.23,'3b9180',.08)
    cyl(0,0,0,3.32,.04,'7dc6a9',64)
    for j,r in enumerate([3.26,3.14,2.59,2.52,2.12,1.97,1.46]):
        ring(0,0,.05,r,.04 if j else .079,lemon if j%2==0 else '318478',64)
    for i in range(24):
        a=tau*i/24
        basis(2.86*sin(a),2.86*cos(a),.043,1,-a)
        box(0,0,0,.22,.22,.049,gold)
        box(0,0,.05,.15,.15,.021,teal)
        for t in [-1,1]:
            beam((.13,t*.11,.064),(.285,0,.064),.018,gold)
            beam((0,t*.16,.064),(.32,t*.16,.064),.013,ivory)
        orb(0,0,.074,.053,mint,ht=.68)
    basis(0,0)
    district('dragon')
    for s in [-1,1]:
        x=s*3.6
        pool(x,.3,.02,.682,1.92,'5ddadd')
        for j in range(6):
            orb(x+rand(-.29,.29),rand(1.98,2.54),.51,rand(.27,.45),pick([navy,'586f74','84a094']),ht=1.68)
        box(x,2.08,.0,1.06,.81,.908,'527775',.14)
        box(x,2.09,.903,.87,.93,.04,sky)
        box(x,1.66,.039,.49,.081,.897,'68d1df')
        for j in range(8):
            u=x-.227+.065*j
            beam((u,1.606,.91),(u,1.44,rand(.04,.24)),.027,pick([ivory,sky,'98dff5']))
        for j in range(14):
            u=x+rand(-.45,.45);v=rand(-1.03,1.38)
            box(u,v,.047,.161,.024,.012,ivory)
        for j in range(4):
            u=x+rand(-.26,.26);v=rand(-1.15,.9)
            pool(u,v,.054,.147,.139,jade)
            orb(u,v,.093,.071,rose,ht=1.22)
        for i in range(7):
            orb(x+rand(-.36,.36),rand(1.44,1.66),.085,.114,ivory,ht=.8)
        for y in [-3.61,-2.68,2.5,3.56]:
            tree(s*3.81,y,rand(.83,1.24),'banyan',.03)
        for i in range(7):
            flowers(rand(3.1,4)*s,rand(-3.98,-1.88),.2,pick([ivory,rose]))
        for y in [-3.55,-1.06,1.06]:
            cyl(s*3.07,y,.06,.179,.12,gold)
            cyl(s*3.07,y,.18,.099,.414,'2b695e')
            orb(s*3.07,y,.66,.162,lemon)
    for x in [-2.41,-1.26,0,1.26,2.41]:
        cyl(x,-3.89,.01,.087,.318,wood)
        orb(x,-3.89,.36,.084,gold)
    beam((-2.41,-3.89,.276),(2.41,-3.89,.276),.041,brick)
    beam((-2.41,-3.89,.137),(2.41,-3.89,.137),.036,gold)

if __name__ == '__main__':
    build('dalat',dalat,0)
    build('space',space,1)
    build('hoian',hoian,2)
    build('dragon',dragon,3)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.overlay.show_overlays=False
            view.region_3d.view_distance=10.3
            view.region_3d.view_rotation=(.95106,.30902,0,0)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/'landscape.blend'),compress=True)


