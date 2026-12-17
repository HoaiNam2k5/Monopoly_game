"""Run in a fresh background Blender process. Source meshes for the lobby film."""
from pathlib import Path
import sys, random, json, struct
from math import sin, cos, pi
import bpy
here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent/'blender'))
import figures as f
from figures import shape, swoop, bead, GOLD, INK, CREAM
dest = here/'assets'
dest.mkdir(exist_ok=True)

def export(name, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.update()
    path = dest/(name+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_animations=False)
    raw = path.read_bytes()
    doc = json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
    assert all('COLOR_0' in p['attributes'] for m in doc['meshes'] for p in m['primitives'])
    if name.startswith('hero'):
        assert {'Blink','Wail','ArmL','ArmR','LegL','LegR','TearL','TearR'} <= {n['name'] for n in doc['nodes']}
    for ob in objects:
        ob.name = name+'_'+ob.name

for k in range(4):
    torso = f.body(k)
    hair, sheen, iris, spark = [
        ('772145','fa5a81','a51d58','ffae65'),
        ('153059','37b5c8','04667f','38ffdc'),
        ('ab3920','ffb931','903312','ffcd35'),
        ('552679','d783ff','5722ae','fa90ff')][k]
    shape('ffe1cf',(0,0,0),(.318,.261,.277),n=36,m=24,taper=-.1)
    shape(hair,(0,.065,.077),(.361,.309,.29),n=32,m=20)
    shape(INK,(0,-.245,-.101),(.051,.012,.036))
    shape('ff6278',(0,-.255,-.114),(.036,.006,.018))
    for s in [-1,1]:
        shape('ff968c',(s*.184,-.197,-.066),(.052,.013,.023),(0,0,33*s))
        bead(GOLD,(s*.312,-.045,-.075),.026)
        swoop(INK,(s*.06,-.241,.113),(s*.14,-.244,.115),(s*.197,-.192,.143),.009)
        for j in range(3):
            swoop(hair,(s*.14,.01,.31),(s*(.43-.05*j),-.09*j,.15),
                  (s*(.34-.039*j),-.104*j,(-.22 if k in [0,3] else -.094)+.035*j),.08)
        if k in [0,3]:
            shape(hair,(s*.347,.09,.117),(.136,.137,.154))
            swoop(sheen,(s*.367,.09,.147),(s*.51,.14,-.06),(s*.395,.22,-.344),.115)
            if k==3:
                shape(hair,(s*.24,0,.376),(.107,.068,.165),(0,s*19,0),taper=.54)
                shape('ff93b7',(s*.24,-.048,.382),(.074,.032,.119),(0,s*19,0),taper=.54)
        else:
            for j in range(3):
                swoop(hair,(s*.04,0,.212),(s*.26,-.073,.218),(s*.403,-.04,.305-j*.115),.088)
    for j in range(-3,4):
        x=j*.079
        y=-.29+.077*(j/3)**2
        end=(x+.052,y,.128-.057*cos(j*2+k))
        swoop(hair,(x*.43,0,.329),(x-.069,y*1.26,.318-.009*j*j),end,.092)
        swoop(sheen,(x*.48,-.057,.335),(x-.067,y*1.55,.32-.008*j*j),end,.016)
    for j in range(5 if k in [0,3] else 0):
        a=j*2*pi/5
        bead('fff2b1',(.277+.044*sin(a),-.222,.173+.044*cos(a)),.031)
    if k in [0,3]:
        bead(GOLD,(.277,-.25,.173),.03)
    if k==2:
        shape('ed9633',(0,.01,.31),(.394,.355,.166),n=28)
        f.band('813129',(0,.01,.31),(.398,.354),.021)
        shape('ffcb57',(0,.001,.282),(.458,.417,.036),n=32)
    if k==1:
        for s in [-1,1]:
            shape(GOLD,(s*.14,-.245,.262),(.122,.053,.108))
            shape('166394',(s*.14,-.272,.262),(.101,.05,.088))
            shape('a8faff',(s*.14,-.32,.28),(.068,.01,.018),(0,-32,0))
        shape(GOLD,(0,-.271,.265),(.061,.02,.017))
    face=f.finish('Head')
    for s in [-1,1]:
        x=s*.127
        shape('ffffff',(x,-.232,.01),(.081,.026,.081),(0,0,24*s),n=24)
        for c,y,z,w,h in [(INK,-.256,.015,.061,.079),(iris,-.262,.009,.054,.069),
                           (spark,-.266,-.027,.044,.028),(INK,-.27,.027,.033,.051)]:
            shape(c,(x,y,z),(w,.009,h),n=20)
        bead('ffffff',(x-.02,-.279,.05),.02)
        bead(CREAM,(x+.023,-.277,-.022),.009)
        swoop(INK,(s*.048,-.263,.05),(s*.139,-.3,.141),(s*.215,-.22,.029),.015)
        swoop(INK,(s*.16,-.272,.076),(s*.212,-.255,.067),(s*.238,-.227,.105),.012)
        o=bpy.data.objects.new('Tear'+('L' if s<0 else 'R'),None)
        f.scene.collection.objects.link(o)
        o.parent=face
        o.location=(s*.157,-.28,-.045)
    f.pivot('Blink',face,(0,-.238,0))
    shape(INK,(0,-.266,-.104),(.075,.016,.06))
    f.pivot('Wail',face,(0,-.266,-.104)).scale=(.0001,)*3
    face.location=(0,.02,.698)
    face.rotation_euler.x=-.19
    export('hero'+str(k),[torso,face,*torso.children,*face.children])
    for ob in (torso,face):
        ob.location.x=(k-1.5)*1.25

# The waterfront is painted as one mesh. Coordinates below are Y-up.
rng=random.Random(42)
def panel(c,*points):
    i=len(f.verts)
    f.faces.append(tuple(range(i,i+len(points))))
    rgb=tuple(int(c[j:j+2],16)/255 for j in (0,2,4))+(1,)
    for x,y,z in points:
        f.verts.append((x,-z,y))
        f.colors.append(rgb)

def wall(c,x,y,z,w,h):
    panel(c,(x-w/2,y,z),(x+w/2,y,z),(x+w/2,y+h,z),(x-w/2,y+h,z))

for i in range(39):
    x=(i%17-8)*3.55
    z=-9-rng.random()*3 if i<17 else -17-rng.random()*10
    wall('342042',x,-1,z,3.65,1)
    floors=rng.choice([1,2,2]) if i<17 else rng.randint(2,6)
    for j in range(floors):
        y=j*1.61
        w=1.61*.91**j
        wall('762c46',x,y,z,w*2,1.67)
        for s in [-1,1]:
            panel('421e3c',(x+s*w,y,z),(x+s*w,y+1.67,z),(x+s*w,y+1.67,z-3),(x+s*w,y,z-3))
        for a in range(-4,5):
            c=rng.choice(['ff8d36','ffdd89','ffc663','ff784b','612741'])
            for b in range(2):
                wall(c,x+a*w*.21,y+.24+b*.62,z+.025,w*.17,.54)
        for a in [-1,0,1]:
            wall('441836',x+a*w*.97,y,z+.04,.115,1.62)
        for a in range(-12,13):
            wall('481837',x+a*w/11,y,z+.27,.046,.45)
        for h in [0,.43]:
            wall('d85835',x,y+h,z+.29,w*2.3,.09)
        def roof(u,v):
            return (x+w*1.32*u,y+1.43+.42*u**6+.88*v**2,z+.77-v*1.96)
        for a in range(-16,16):
            l,r=a/16,(a+1)/16
            for b in range(4):
                p,q=b/4,(b+1)/4
                panel(['23224b','363669','48467f'][a%3],roof(l,p),roof(r,p),roof(r,q),roof(l,q))
            for h,c in [(-.115,'3c1536'),(-.035,'ffb654')]:
                panel(c,roof(l,0),roof(r,0),*( (X,Y+h,Z+.006) for X,Y,Z in (roof(r,0),roof(l,0)) ))
        for s in [-1,1]:
            bead('ffba55',(x+s*w*1.32,-z-.77,y+1.91),.085)
for x,z in [(-8,-6),(6,-7),(12,-6),(-13,-8),(1,-10)]:
    shape('462149',(x,-z,-.84),(1.65,1.05,.38))
    for i in range(13):
        u=rng.uniform(-2,2)
        h=rng.uniform(2.4,4.3)-abs(u)*.55
        swoop('411e3e',(x,-z,-2.8),(x+u*.2,-z,h),(x+u,-z,h),.104)
        for j in range(19):
            a,b,d=[rng.uniform(-.72,.72) for _ in range(3)]
            shape(['9e3066','ea5986','ff95aa'][int((b+.72)*2)],(x+u+a,-z+d,h+b*.54),(.38,.34,.255),n=7,m=4)
export('Canal',[f.finish('Quay')])
bpy.ops.wm.save_as_mainfile(filepath=str(here/'Festival.blend'),compress=True)
