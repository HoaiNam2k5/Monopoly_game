"""Run in a fresh background Blender process. Source meshes for the lobby film."""
from pathlib import Path
import sys, random, json, struct
from math import sin, cos, pi
import bpy
here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent/'blender'))
import figures as f
from figures import shape, swoop, bead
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
    face=f.anime_head(k)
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
