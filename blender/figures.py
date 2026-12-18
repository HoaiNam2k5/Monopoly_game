"""Build eight one-metre tabletop figures with vertex-painted bodies and nodding heads.

Usage from repo root: blender -b --factory-startup --python-exit-code 1 -P blender/figures.py
The local front is -Y. The glTF exporter changes Z-up to Y-up.
"""
from math import pi, sin, cos, radians
from pathlib import Path
import json
import struct
import sys
import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "public/models"
DEST.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start, scene.frame_end = 1, 97
mat = bpy.data.materials.new("Candy enamel")
mat.use_nodes = True
nodes = mat.node_tree.nodes
bsdf = nodes.get("Principled BSDF")
bsdf.inputs["Roughness"].default_value = .32
paint = nodes.new("ShaderNodeVertexColor")
paint.layer_name = "Paint"
mat.node_tree.links.new(paint.outputs["Color"], bsdf.inputs["Base Color"])

INK, CREAM, GOLD, RED, PINK = "200e24", "fff6e0", "ffb625", "e53242", "ff7385"
SKIN, BROWN, LILAC, AQUA = "ffcfb1", "71332a", "ac76fa", "159b98"
NAMES = ["Mo", "Pilot", "Photographer", "Kitty", "Capy", "Duke", "Frog", "Ginger"]
SIDES = [-1, 1]


def shape(color, pos, r, rot=(0, 0, 0), n=12, m=8, taper=0):
    """Smooth ellipsoid or tapered cap, with welded spherical poles."""
    matrix = Euler(tuple(map(radians, rot))).to_matrix()
    center = Vector(pos)
    base = len(verts)
    rgb = tuple(int(color[i:i+2], 16)/255 for i in (0, 2, 4)) + (1,)
    for j in range(m+1):
        lat = pi * (j/m - .5)
        width = cos(lat) * (1 - taper*sin(lat))
        # Painted warm occlusion under each lock, sleeve, petal and cheek.
        t = (1-sin(lat))**2 * .25
        tone = tuple(c*(1-t*d) for c,d in zip(rgb, (.11,.33,.22,0)))
        for i in range(1 if j in (0, m) else n):
            a = 2*pi*i/n
            p = Vector((r[0]*width*cos(a), r[1]*width*sin(a), r[2]*sin(lat)))
            verts.append(center + matrix @ p)
            colors.append(tone)
    def index(i, j):
        if j == 0:
            return base
        return base + 1 + (j-1)*n + (i % n if j != m else 0)
    for j in range(m):
        for i in range(n):
            quad = [index(i,j), index(i+1,j), index(i+1,j+1), index(i,j+1)]
            faces.append(list(dict.fromkeys(quad)))


def bead(color, pos, size):
    shape(color, pos, (size,)*3, n=8, m=6)


def swoop(color, start, bend, end, radius, *, flat=.65, steps=10):
    """A tapered quadratic sweep in head space for hair, lashes and seams."""
    a,b,c = map(Vector,(start,bend,end))
    base = len(verts)
    rgb = tuple(int(color[i:i+2],16)/255 for i in (0,2,4))
    for i in range(steps+1):
        t = i/steps
        at = a*(1-t)**2 + b*(2*t*(1-t)) + c*t*t
        tangent = ((b-a)*(1-t)+(c-b)*t).normalized()
        cross = tangent.cross(Vector((0,1,0))).normalized()
        depth = tangent.cross(cross)
        r = radius * (.07+.93*sin(t*pi)**.58)
        for j in range(8):
            angle = j*pi/4
            verts.append(at+r*(cross*cos(angle)+depth*flat*sin(angle)))
            tone = .84+.16*sin(angle)
            colors.append(tuple(v*tone for v in rgb)+(1,))
            if i:
                u = base+(i-1)*8+j
                v = base+(i-1)*8+(j+1)%8
                faces.append((u,v,v+8,u+8))
    faces.append(tuple(reversed(range(base,base+8))))
    faces.append(tuple(range(base+steps*8,base+steps*8+8)))


def band(color, pos, radius, tube, vertical=False):
    """Elliptical piping on accessories, with a seamless rounded section."""
    x,y,z = pos
    rx,ry = radius
    n,m = 28,6
    base = len(verts)
    rgb = tuple(int(color[i:i+2],16)/255 for i in (0,2,4))+(1,)
    def index(i,j):
        return base+(i%n)*m+j%m
    for i in range(n):
        a=2*pi*i/n
        for j in range(m):
            b=2*pi*j/m
            u=(rx+tube*cos(b))*cos(a)
            v=(ry+tube*cos(b))*sin(a)
            h=tube*sin(b)
            verts.append((x+u,y-h,z+v) if vertical else (x+u,y+v,z+h))
            colors.append(rgb)
            faces.append([index(i,j),index(i+1,j),index(i+1,j+1),index(i,j+1)])


def finish(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    layer = mesh.color_attributes.new(name="Paint", type="BYTE_COLOR", domain="POINT")
    for i, rgb in enumerate(colors):
        layer.data[i].color_srgb = rgb
    mesh.polygons.foreach_set("use_smooth", [True]*len(mesh.polygons))
    mesh.materials.append(mat)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    verts.clear()
    colors.clear()
    faces.clear()
    return obj


def pivot(name,parent,location):
    # Keep each joint's local axes aligned with its parent. Vertex coordinates
    # are authored in the parent space, so move them into joint space here.
    obj=finish(name)
    obj.parent=parent
    obj.location=location
    for v in obj.data.vertices:
        v.co -= obj.location
    return obj


variant = sys.argv[-1] if __name__ == "__main__" and sys.argv[-1] in ("male", "female") else ""
def feminine(k):
    return variant == "female" or (not variant and k in (0,3))

def fabric(rings, pleat=0, cx=0, cy=0, n=32):
    """Closed tailored contour with hand-painted edges and optional folded hem."""
    base = len(verts)
    for row,(z,rx,ry,c) in enumerate(rings):
        rgb = tuple(int(c[i:i+2],16)/255 for i in (0,2,4))
        for j in range(n):
            a = j*2*pi/n
            fold = cos(a*10)
            f = 1 + pleat*fold*max(0,1-row/(len(rings)-1))
            verts.append((cx+rx*cos(a)*f,cy+ry*sin(a)*f,z))
            colors.append(tuple(v*(1-pleat*(1-fold)*.8) for v in rgb)+(1,))
            if row:
                v = base+(row-1)*n+j
                w = base+(row-1)*n+(j+1)%n
                faces.append((v,w,w+n,v+n))
    faces.append(tuple(reversed(range(base,base+n))))
    faces.append(tuple(range(len(verts)-n,len(verts))))


def body(k):
    girl = feminine(k)
    suit = ["db375f" if girl else "356bea", "179984", "df7523", "8250d6",
            "188e96","713399","3a9d44","ec5262"][k]
    skin = [SKIN]*4 + ["b67845", CREAM, "80cb34", "ff9526"]
    navy = "251c46"
    w = .113 if girl else .139
    # Tailored jacket with a fitted waist, miniature lapels and enamel brooch.
    fabric([(.249,w,.082,navy),(.326,w*.85,.078,suit),(.408,w,.095,suit),
            (.467,w*1.04,.098,suit),(.494,w*.61,.065,CREAM),(.504,.047,.043,SKIN),(.553,.044,.041,SKIN)])
    shape(CREAM,(0,-.085,.412),(.062,.02,.089),taper=-.5)
    for s in SIDES:
        swoop(navy,(s*.089,-.083,.495),(s*.07,-.124,.42),(0,-.104,.343),.023)
        swoop(GOLD,(s*.087,-.098,.475),(s*.043,-.128,.39),(0,-.114,.346),.007)
        shape(suit if girl else navy,(s*.036,-.123,.437),(.043,.019,.026),(0,s*-18,0))
    bead(GOLD,(0,-.142,.436),.02)
    bead("67f7ef",(0,-.158,.439),.012)
    if girl:
        fabric([(.195,.178,.143,navy),(.202,.189,.149,CREAM),(.215,.186,.146,CREAM),
                (.221,.184,.143,GOLD),(.229,.182,.14,suit),(.26,.158,.125,suit),
                (.323,.097,.082,navy)],.082,n=60)
    else:
        fabric([(.207,.139,.11,navy),(.258,.137,.112,navy),(.31,.119,.089,navy)])
        for s in SIDES:
            shape(suit,(s*.092,.013,.283),(.068,.099,.081),(0,-s*14,0))
    fabric([(.298,w,.093,navy),(.315,w,.095,navy),(.321,w,.093,GOLD)])
    shape(GOLD,(0,-.097,.31),(.024,.009,.02),(0,45,0),n=6,m=4)
    if k==1:
        band(RED,(0,0,.481),(.123,.102),.026)
        swoop(RED,(.068,-.095,.478),(.205,-.156,.349),(.292,-.11,.433),.034)
    if k==2:
        for s in SIDES:
            swoop(BROWN,(s*.09,-.09,.471),(s*.113,-.14,.388),(s*.054,-.159,.338),.011)
        shape(INK,(0,-.14,.33),(.087,.034,.055))
        band(GOLD,(0,-.175,.33),(.036,.036),.008,True)
        bead("368797",(0,-.169,.33),.032)
        bead(CREAM,(.01,-.201,.34),.009)
    if k in (4,7):
        for i in range(-4,5):
            bead(GOLD,(i*.022,-.115+i*i*.002,.363+i*i*.003),.011)
    torso=finish(NAMES[k]+"_Body")
    for s,side in zip(SIDES,"LR"):
        x = w*s
        sleeve=.048 if girl else .059
        shape(suit,(x*1.23,-.009,.417),(sleeve,sleeve,.083),(0,-s*22,0))
        shape(CREAM if girl else suit,(x*1.55,-.039,.36),(sleeve*.85,sleeve*.88,.076),(-28,-s*24,0))
        shape(GOLD,(x*1.67,-.063,.329),(sleeve*.88,sleeve*.89,.014),(-22,-s*22,0))
        bead(skin[k],(x*1.76,-.082,.304),sleeve*.86)
        bead(skin[k],(x*1.76-s*.029,-.103,.316),.016)
        pivot("Arm"+side,torso,(x,0,.463))
        lx=(.064 if girl else .071)*s
        r=.041 if girl else .052
        fabric([(.045,r,.046,navy),(.12,r*.88,.042,navy),(.157,r,.046,navy),
                (.163,r,.046,GOLD),(.166,r,.046,CREAM),(.253,r*1.14,.052,CREAM if girl else navy)],cx=lx,n=16)
        shape(navy,(lx,-.024,.033),(r*1.36,.082,.032))
        shape(suit,(lx,-.024,.053),(r*1.35,.081,.04))
        shape(CREAM,(lx,-.062,.079),(r,.033,.013))
        bead(GOLD,(lx,-.069,.086),.013)
        pivot("Leg"+side,torso,(lx,0,.238))
    return torso


def anime_head(k):
    girl = feminine(k)
    hair, sheen, iris, spark = [
        ('52213f','d95679','9a2053','ffbf78') if girl else ('182142','5481dd','1256b9','45f6ff'),
        ('153059','37b5c8','04667f','38ffdc'),
        ('99351e','ffad38','903312','ffcd35'),
        ('482168','c375f2','5722ae','fa90ff')][k]
    shape('ffe1cf',(0,0,0),(.307,.257,.257) if girl else (.31,.258,.249),n=36,m=24,taper=-.16)
    shape(hair,(0,.056,.076),(.343,.298,.29),n=32,m=20)
    # Smile, blush, rim of ear and wispy side fringe.
    shape('61243a',(0,-.235,-.098),(.04,.01,.022),taper=-.4)
    shape('fd7a87',(0,-.243,-.104),(.028,.005,.01))
    for s in SIDES:
        shape('ff998e' if girl else 'ffc4ae',(s*.177,-.193,-.061),(.044,.01,.017) if girl else (.027,.008,.011),(0,0,33*s))
        for j in range(3 if girl else 0):
            shape("ffdbcd",(s*(.161+j*.014),-.208+j*.006,-.06),(.003,.004,.009),(0,21,0),n=6,m=4)
        bead(SKIN,(s*.292,-.029,-.033),.043)
        bead(GOLD,(s*.302,-.067,-.072),.019)
        swoop(INK,(s*.071,-.239,.108),(s*.144,-.245,.144),(s*.2,-.193,.135),.009)
        for j in range(3):
            swoop(hair,(s*.11,.018,.331),(s*(.44-.046*j),-.119*j,.143),
                  (s*(.339-.041*j),-.123*j,(-.225 if girl else -.042)+.035*j),.074)
        if girl:
            # Long curled locks in two planes; tapered streaks follow each ribbon.
            for j in range(3):
                a=(s*(.239+j*.033),.126,.207-j*.032)
                b=(s*(.452-j*.022),.055+j*.059,-.174)
                c=(s*(.234+j*.08),.064+j*.089,-.426+j*.042)
                swoop(hair,a,b,c,.095,flat=.88,steps=14)
                swoop(sheen,(a[0],a[1]-.046,a[2]),(b[0]+s*.035,b[1]-.118,b[2]),c,.023)
            if s>0:
                for j in range(3):
                    bead('ffce5d',(.313,-.169,.095-j*.029),.01)
        else:
            for j in range(3):
                swoop(hair,(s*.037,.05,.23),(s*.31,-.015,.255-j*.049),(s*.415,-.075,.305-j*.124),.06)
            swoop(INK,(s*.048,-.26,.084),(s*.129,-.252,.117),(s*.204,-.197,.13),.017)
            for j in range(2):
                shape('ffcb54',(s*(.268+j*.031),-.217,.153-j*.022),(.009,.014,.046),(0,-s*38,0))
        if k==3:
            shape(hair,(s*.24,0,.376),(.107,.068,.165),(0,s*19,0),taper=.54)
            shape('ff93b7',(s*.24,-.048,.382),(.074,.032,.119),(0,s*19,0),taper=.54)
    # Asymmetric, swept fringe with small painted specular ribbons.
    for j in range(-3,4):
        x=j*.077
        y=-.287+.069*(j/3)**2
        end=(x+.026,y,.123-.064*cos(j*2+k)) if girl else (x-.055,y,.121-.078*cos(j*2+k))
        start=(x*.5+.031,-.011,.34)
        mid=(x-.095 if girl else x+.074,y*1.39,.329-.009*j*j)
        swoop(hair,start,mid,end,.084,flat=.77,steps=14)
        swoop(sheen,(start[0],-.036,.34),(mid[0]-.026,y*1.8,.333-.009*j*j),end,.013,flat=.5)
    if girl:
        swoop(hair,(0,0,.315),(.036,-.1,.497),(.158,-.05,.395),.031)
    else:
        for j in range(4):
            x=.068*j-.145
            swoop(hair,(x,0,.27),(x+.083,-.065,.41),(x+.163,-.06,.425-.018*j),.059)
            swoop(sheen,(x,-.065,.314),(x+.083,-.116,.41),(x+.148,-.078,.416-.018*j),.009)
    if girl:
        for j in range(5):
            a=j*2*pi/5
            shape('fff2bc',(.286+.043*sin(a),-.215,.147+.043*cos(a)),(.024,.022,.04),(0,a*180/pi,0))
        bead(GOLD,(.286,-.24,.147),.026)
    if k==2:
        shape('ed9633',(0,.01,.31),(.394,.355,.166),n=28)
        band('813129',(0,.01,.31),(.398,.354),.021)
        shape('ffcb57',(0,.001,.282),(.458,.417,.036),n=32)
    if k==1:
        for s in [-1,1]:
            shape(GOLD,(s*.14,-.302,.262),(.122,.053,.108))
            shape('166394',(s*.14,-.327,.262),(.101,.05,.088))
            shape('a8faff',(s*.14,-.375,.28),(.068,.01,.018),(0,-32,0))
        shape(GOLD,(0,-.329,.265),(.061,.02,.017))
    face=finish(NAMES[k]+'_Head')
    for s in [-1,1]:
        eye_start=len(verts)
        x=s*.121
        shape('ffffff',(x,-.232,.01),(.081,.026,.085),(0,0,24*s),n=24)
        for c,y,z,w,h in [(INK,-.256,.015,.061,.079),(iris,-.262,.009,.054,.069),
                           (spark,-.266,-.027,.044,.028),(INK,-.27,.027,.033,.051)]:
            shape(c,(x,y,z),(w,.009,h),n=20)
        bead('ffffff',(x-.02,-.279,.05),.02)
        bead(CREAM,(x+.023,-.277,-.022),.011)
        bead(CREAM,(x+.013,-.281,.062),.006)
        swoop(INK,(s*.048,-.263,.05),(s*.139,-.3,.141),(s*.215,-.22,.029),.015)
        if girl: swoop(INK,(s*.16,-.272,.076),(s*.212,-.255,.067),(s*.238,-.227,.105),.012)
        if not girl:
            # More angular eye silhouette and a flatter upper lash on the boy.
            for pt in verts[eye_start:]:
                pt.z = pt.z*.81+.003
        o=bpy.data.objects.new('Tear'+('L' if s<0 else 'R'),None)
        scene.collection.objects.link(o)
        o.parent=face
        o.location=(s*.157,-.28,-.045)
    pivot('Blink',face,(0,-.238,0))
    shape(INK,(0,-.266,-.104),(.075,.016,.06))
    pivot('Wail',face,(0,-.266,-.104)).scale=(.0001,)*3
    return face


def eyes(k):
    for s in SIDES:
        x = s*.121
        if k == 4:
            band(GOLD,(x,-.267,.018),(.136,.091),.01,True)
            shape(INK,(0,-.25,.032),(.08,.024,.021))
            continue
        if k == 6:
            bead("83c830", (x,-.079,.107),.151)
            shape("ff8570",(s*.202,-.201,-.044),(.056,.019,.031),(0,0,s*37))
            continue
        if k == 3 and s==1:
            swoop(INK,(.04,-.272,-.01),(.102,-.283,.089),(.209,-.238,.004),.021)
            swoop(INK,(.116,-.268,.033),(.19,-.264,.042),(.226,-.231,.077),.011)
            shape("ff8a97",(.154,-.232,-.045),(.067,.019,.027),(0,-8,17))
            for j in (-1,0,1):
                shape(CREAM,(.154+j*.024,-.254,-.044),(.005,.003,.013),(0,21,0),n=6,m=4)
            continue
        if k in (2,7):
            shape(BROWN if k==2 else "ec681f", (x,-.232,.005),(.118,.042,.127))
            shape(CREAM,(x,-.245,.005),(.105,.039,.114))
        if k<4:
            y=-.283 if k==2 else -.238
            swoop(BROWN,(x-s*.065,y-.015,.098),(x,y-.024,.147),(x+s*.055,y-.01,.101),.009)
        if k==2:
            band(GOLD,(x,-.293,.005),(.112,.12),.013,True)
        if k == 5:
            shape(BROWN,(x,-.26,.09),(.112,.022,.028),(0,-s*24,0))
        if k in (0,1,2,3):
            shape("ff8a89", (s*.195,-.201,-.091),(.056,.017,.029),(0,0,s*37))
            bead("fff0c8",(s*.186,-.222,-.084),.009)
    if k == 2:
        shape(BROWN,(0,-.273,.02),(.043,.015,.012))


def expressions(k,face):
    # In glTF, vertical scaling around this pivot closes both eyes.
    height=.107 if k==6 else .018 if k==4 else 0
    depth=.283 if k in (2,7) else .238
    for s in SIDES:
        x=s*.121
        if k==4:
            shape(INK, (x,-.243,.018), (.135,.046,.089))
            shape("627188",(x,-.289,.051),(.048,.008,.011),(0,-32,0))
            shape(CREAM,(x+.034,-.289,.043),(.033,.008,.007),(0,-32,0))
            continue
        if k==6:
            bead(CREAM,(x,-.155,.109),.123)
            bead(INK,(x+s*.031,-.264,.109+s*.039),.059)
            bead("ffffff",(x+s*.031-.019,-.314,.13+s*.039),.019)
            continue
        if k==3 and s==1:
            continue  # the permanent wink belongs to the head
        iris = ["9e412d","00867d","9f5528","a34bec",INK,"365d98",INK,"148690"][k]
        y=-depth
        shape(CREAM,(x,y+.012,.0),(.084,.032,.092))
        shape(INK,(x,y-.005,.004),(.077,.034,.094),n=18)
        # Nested iris, translucent-looking lower crescent and off-axis catchlights.
        rim=["ffc367","49ffda","ffa953","ff9bf7",INK,"85dbff",INK,"86ffde"][k]
        shape(iris,(x,y-.021,-.011),(.064,.025,.068),n=20)
        shape(rim,(x,y-.034,-.038),(.051,.015,.033),n=16)
        shape("160c20",(x,y-.039,.018),(.048,.016,.061),n=18)
        bead("ffffff",(x-.026,y-.055,.043),.026)
        bead("fff9cf",(x+.03,y-.051,-.023),.012)
        if k<4:
            swoop(INK,(x-s*.071,y-.032,.027),(x,y-.042,.154),(x+s*.086,y-.03,.023),.012)
        if k in (0,3):
            shape(INK,(x+.056*s,y-.012,.068),(.052,.012,.012),(0,-s*25,0))
    pivot("Blink",face,(0,-depth,height))
    for s,side in zip(SIDES,"LR"):
        anchor=bpy.data.objects.new("Tear"+side,None)
        scene.collection.objects.link(anchor)
        anchor.parent=face
        anchor.empty_display_size=.014
        anchor.location=(s*.161,-(.34 if k==6 else depth+.084),height-.029)

    # The wail overlays the resting expression only when scaled up in-game.
    y=-[.285,.286,.291,.285,.357,.404,.323,.307][k]
    z=-[.119,.106,.135,.119,.134,.115,.116,.143][k]
    w=.157 if k in (5,6) else .117
    shape("521232",(0,y+.044,z),(w,.058,.096),n=20)
    shape(INK,(0,y+.013,z),(w*.89,.03,.081),n=20)
    shape(PINK,(0,y-.013,z-.046),(w*.61,.013,.031))
    shape(CREAM,(0,y-.012,z+.043),(w*.69,.013,.022))
    pivot("Wail",face,(0,y,z)).scale=(.0001,)*3


def head(k):
    base = [SKIN]*4 + ["c78449", "fff7df", "87cd30", "ff9725"]
    shape(base[k], (0,0,0), (.317,.257,.27), n=32,m=20,taper=.09)
    if k < 4:
        hair = ["4d1d29", "291421", "5b2d23", "7642b2"][k]
        highlight = ["a65242","68414d","bf7543","d790ff"][k]
        for i in range(-2,3):
            # Swept, overlapping sculpted bangs with silk highlights.
            x=.089*i
            y=-.229+.008*i*i
            z=.168-.007*abs(i)
            a=(20*i+7 if k in (0,3) else -31+i*3)
            shape(hair,(x,y,z),(.062,.049,.069 if k!=3 else .097),(0,a,0),taper=-.33)
            shape(highlight,(x-.009,y-.048,z),(.029,.005,.008),(0,a,0))
        shape(hair, (0,.064,.047),(.344,.252,.288),n=18,m=12)
        for s in SIDES:
            shape(SKIN,(s*.296,-.016,-.047),(.061,.05,.069))
            bead(GOLD,(s*.319,-.061,-.093),.021)
            shape(hair,(s*.263,-.146,.014),(.048,.058,.156),(0,-s*11,0),taper=-.48)
            shape(highlight,(s*.274,-.198,.046),(.01,.011,.059),(0,-s*11,0))
            shape(hair, (s*.27,-.086,.049), (.062,.085,.191), (0,-s*16,0))
            shape(hair, (s*.105,-.181,.177),(.156,.075,.078),(0,s*26,0))
            if k in (0,3):
                for j in range(4):
                    bead(hair, (s*(.268+.011*j),.045,-.07-.078*j),.097-j*.009)
                bead(PINK,(s*.302,.024,-.277),.054)
        if k==1:
            swoop("691833",(-.073,-.241,-.084),(.012,-.267,-.158),(.093,-.24,-.063),.032)
            swoop(CREAM,(-.062,-.258,-.083),(.012,-.277,-.139),(.082,-.256,-.071),.018)
        elif k==2:
            shape("61182c",(0,-.242,-.138),(.034,.018,.044))
            shape(PINK,(0,-.258,-.155),(.021,.008,.019))
        else:
            shape("61182c",(0,-.242,-.102),(.065,.02,.049))
            shape(PINK,(0,-.258,-.118),(.045,.01,.026))
            shape(CREAM,(0,-.261,-.078),(.043,.008,.009))
        for s in SIDES:
            if k in (0,3):
                swoop(hair,(s*.208,-.19,.196),(s*.312,-.235,-.093),(s*.214,-.185,-.178),.042)
                swoop(highlight,(s*.235,-.245,.124),(s*.27,-.249,.018),(s*.239,-.236,-.071),.009)
        if k!=2:
            sign=1 if k==1 else -1
            swoop(hair,(-sign*.103,-.235,.205),(sign*.013,-.307,.139),(sign*.074,-.274,.058),.049)
            swoop(highlight,(-sign*.076,-.27,.206),(sign*.015,-.326,.132),(sign*.057,-.302,.115),.009)
        if k == 0:
            shape("ff4591",(0,-.006,.232),(.37,.318,.152),(0,9,0),n=28,m=14)
            for s in SIDES:
                for j in range(3):
                    shape("ef1955",(s*.318,.014*j,-.113),(.062,.053,.095),(0,s*(42*j-42),0))
                bead(GOLD,(s*.323,-.042,-.118),.042)
            bead("cc1559",(-.071,0,.389),.033)
            for i in range(5):
                a=2*pi*i/5
                bead(CREAM,(-.193+.055*cos(a),-.262,.244+.055*sin(a)),.035)
            bead(GOLD,(-.193,-.281,.244),.032)
            for i in (-1,1):
                shape("ef1f5e",(-.185+i*.071,-.271,.244),(.054,.027,.07),(0,i*29,0))
            bead("fff9db",(-.194,-.311,.243),.035)
        if k in (1,2):
            hat = AQUA if k==1 else GOLD
            shape(hat,(0,.008,.226),(.335,.295,.168),n=18)
            shape(hat,(0,-.208,.196),(.287,.155,.032))
            bead(hat,(0,.01,.398),.027)
            if k==2:
                band("9c4824",(0,0,.232),(.333,.294),.018)
                shape("ea8022",(0,-.289,.306),(.093,.026,.072))
                shape(CREAM,(0,-.313,.31),(.052,.012,.051))
                bead(BROWN,(0,-.323,.309),.028)
            if k == 1:
                for s in SIDES:
                    shape(GOLD,(s*.132,-.216,.265),(.135,.061,.113))
                    shape("24566a",(s*.132,-.245,.265),(.112,.057,.09))
                    shape("aefbff",(s*.14,-.3,.28),(.06,.01,.015),(0,-33,0))
                    bead(BROWN,(s*.31,0,.018),.068)
        if k==3:
            shape(LILAC,(0,.028,.156),(.371,.268,.206),n=18)
            for s in SIDES:
                shape("7446ad",(s*.318,.017,0),(.077,.129,.128))
                shape("ec8aff",(s*.352,.017,0),(.045,.105,.103))
                bead("ffeb89",(s*.305,-.128,-.11),.046)
            for i in range(-2,3):
                bead(CREAM,(i*.039,-.226,.286-.012*i*i),.024)
            for s in SIDES:
                swoop("7745ba",(s*.106,-.234,.232),(s*.26,-.25,.163),(s*.195,-.228,.069),.046)
                bead("ffda62",(s*.289,-.12,.217),.029)
    if k in (3,7):
        for s in SIDES:
            shape(LILAC if k==3 else base[k],(s*.208,0,.239),(.107,.092,.167),(0,s*25,0),taper=.75)
            shape(PINK,(s*.229,-.072,.258),(.061,.034,.101),(0,s*25,0),taper=.75)
    if k == 4:
        for s in SIDES:
            bead("a05a36",(s*.235,0,.19),.083)
            bead("613622",(s*.235,-.056,.19),.042)
        shape("e8ac70",(0,-.216,-.097),(.165,.117,.092))
        shape(BROWN,(0,-.33,-.068),(.061,.029,.031))
        swoop(BROWN,(-.062,-.326,-.128),(.047,-.347,-.158),(.117,-.298,-.086),.012)
        for s in SIDES:
            shape("ff9364",(s*.192,-.201,-.086),(.046,.019,.027),(0,0,s*34))
            shape("4aaa28",(s*.059,-.05,.291),(.072,.038,.025),(0,-s*27,0))
        bead("ff8705",(0,.012,.334),.105)
        shape("52aa36",(.043,0,.439),(.071,.039,.023),(0,-23,0))
    if k==5:
        shape("72223e",(0,-.255,-.1),(.141,.11,.071))
        shape(PINK,(0,-.322,-.13),(.091,.053,.034))
        for s in SIDES:
            shape("ff8256",(s*.199,-.207,-.081),(.049,.024,.037),(0,0,s*35))
            shape("f8c449",(s*.279,-.095,-.098),(.035,.038,.087),(0,-s*54,0),taper=.57)
        shape("ff7922",(0,-.257,-.083),(.154,.122,.045))
        shape(GOLD,(0,-.271,-.054),(.172,.123,.045))
        shape(GOLD,(0,0,.249),(.184,.18,.075))
        band("fff28e",(0,0,.276),(.176,.175),.016)
        bead(RED,(0,-.18,.294),.042)
        bead(CREAM,(-.012,-.213,.311),.013)
        for i in range(6):
            a=2*pi*i/6
            x,y=.139*cos(a),.139*sin(a)
            shape(GOLD,(x,y,.317),(.052,.052,.108),taper=.6)
            bead(RED,(x,y,.419),.031)
    if k == 6:
        shape(INK,(0,-.236,-.09),(.163,.035,.068))
        shape(PINK,(.066,-.265,-.139),(.066,.035,.08),(0,-24,0))
        shape(CREAM,(0,0,.262),(.221,.18,.049))
        shape(GOLD,(0,-.024,.297),(.122,.114,.082))
        for s in SIDES:
            bead("508e25",(s*.027,-.261,.018),.012)
        swoop("cd385d",(.033,-.302,-.1),(.067,-.302,-.135),(.075,-.301,-.18),.008)
        bead(CREAM,(-.047,-.121,.331),.021)
    if k == 7:
        for s in SIDES:
            for j in range(2):
                swoop("bc4728",(s*.313,-.067,.027-.065*j),(s*.286,-.15,.019-.065*j),(s*.21,-.192,.025-.06*j),.023)
            swoop("7a3227",(0,-.283,-.097),(s*.045,-.297,-.157),(s*.101,-.279,-.104),.01)
            shape(CREAM,(s*.07,-.237,-.097),(.078,.042,.065))
            for j in (-1,1):
                shape(BROWN,(s*.237,-.19,-.096+.025*j),(.114,.009,.009),(0,-s*j*12,0))
        shape(PINK,(0,-.266,-.175),(.034,.012,.031))
        bead(PINK,(0,-.27,-.07),.029)
        shape(INK,(0,-.242,-.148),(.043,.026,.061))
        for i in [-1,0,1]:
            x,z=.224*i,.264-.098*abs(i)
            shape("fb408b",(x,-.151,z),(.124,.084,.091),(0,i*29,0))
            for j in [-1,1]:
                shape("ff93b6",(x+.073*j,-.151,z-i*j*.038),(.018,.09,.094),(0,i*29,0))
    eyes(k)


verts, faces, colors = [], [], []
if __name__ == "__main__":
    for k, name in enumerate(NAMES):
        torso = body(k)
        if k < 4:
            face = anime_head(k)
        else:
            head(k)
            if variant:
                for s in SIDES:
                    if variant=="male":
                        shape("30365b",(s*.291,-.061,.019),(.064,.091,.107))
                        bead(GOLD,(s*.343,-.089,.016),.039)
                    else:
                        shape("ff3c87",(.214+s*.06,-.214,.194),(.083,.055,.066),(0,-s*25,0))
                        bead(CREAM,(s*.284,-.096,-.073),.035)
                if variant=="female":
                    bead(GOLD,(.214,-.268,.191),.039)
            face = finish(name+"_Head")
            expressions(k,face)
        pieces=[*torso.children,*face.children]
        face.location.z = .756 if k < 4 else .719
        face.location.y = .078
        for frame, nod, turn in [(1,40,0),(25,44,6),(49,40,0),(73,44,-6),(97,40,0)]:
            face.rotation_euler = (-radians(nod),0,radians(turn))
            face.keyframe_insert(data_path="rotation_euler",frame=frame)
        action = face.animation_data.action
        action.name = "Idle"
        scene.frame_set(1)
        # Normalize using the true posed vertex bounds. Each exported file is centred at the feet.
        coords = [obj.matrix_world @ v.co for obj in [torso,face,*pieces] if obj.type=="MESH" for v in obj.data.vertices]
        low, high = min(p.z for p in coords), max(p.z for p in coords)
        size = high-low
        width = (max(p.x for p in coords)-min(p.x for p in coords))/size
        assert width < (1.03 if k < 4 else .8), (name,width)
        for obj in (torso,face):
            obj.location.z = (obj.location.z-low)/size
            obj.scale = (1/size,)*3
            obj.select_set(True)
        for obj in pieces:
            obj.select_set(True)
        bpy.context.view_layer.update()
        target=DEST/f"pawn{k}{variant}.glb"
        bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',use_selection=True,
            export_animations=True,export_animation_mode='ACTIONS',export_frame_range=True,export_yup=True)
        data = target.read_bytes()
        assert data[:4]==b'glTF'
        info = json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
        clips = [clip["name"] for clip in info['animations']]
        assert clips == ['Idle'], clips
        assert len(info["meshes"])==8
        assert all("." not in m["name"] for m in info["meshes"])
        nodes = {n["name"]:n for n in info["nodes"]}
        for joint in ("ArmL","ArmR","LegL","LegR","Blink","TearL","TearR","Wail"):
            n=nodes[joint]
            assert "rotation" not in n and "matrix" not in n, n
            expect=.0001 if joint=="Wail" else 1
            assert all(abs(s-expect)<1e-7 for s in n.get("scale",[1]*3)), n
            parent=name+("_Body" if joint.startswith(("Arm","Leg")) else "_Head")
            assert info["nodes"].index(n) in nodes[parent]["children"]
        assert all('COLOR_0' in mesh["primitives"][0]["attributes"] for mesh in info["meshes"])
        print(name, len(data), width, clips)
        for obj in pieces:
            obj.select_set(False)
            obj.name=name+"_"+obj.name
            if obj.type=='MESH':
                obj.data.name=obj.name
        action.name = name+"_Idle"
        for obj in (torso,face):
            obj.select_set(False)
            obj.location.x += k%4-1.5
            obj.location.y += k//4*1.2
    if not variant: bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"blender"/"figures.blend"),compress=True)
