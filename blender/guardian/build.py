"""Jade tide guardian. Run Blender 5.3.1 in background with --factory-startup.
Local X faces forward, Z up. Geometry in board units. No external input.
"""
import bpy, sys
from pathlib import Path
from math import pi,sin,cos
from mathutils import Vector, Euler
base=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
S=bpy.context.scene
S.frame_start,S.frame_end,S.render.fps=1,55,24
clay='--clay' in sys.argv
V,F,M,UV,C,W=[],[],[],[],[],[]
# Section sweeps: radius and height are independent. Catmull-Rom for taper.
def smooth(seq,steps):
    for i in range(len(seq)-1):
        a,b,c,d=seq[max(i-1,0)],seq[i],seq[i+1],seq[min(i+2,len(seq)-1)]
        for j in range(steps):
            t=j/steps
            yield [B+.5*t*(D-A+t*(2*A-5*B+4*D-E+t*(3*(B-D)+E-A))) for A,B,D,E in zip(a,b,c,d)]
    yield seq[-1]
def rgb(h): return Vector([int(h[i:i+2],16)/255 for i in (0,2,4)])
island=0
def tube(points,col,n=9,steps=2,mat=1,axis=(0,1,0),pin=None,body=False):
    global island
    code=island
    island+=1
    def tex(u,v):
        if body: return (u,.25+.75*v)
        return (((code%12)+.02+.96*u)/12,.055+((code//12)+.05+.9*v)*.021)
    path=list(smooth([list(p[:4])+[p[-1]] for p in points],steps))
    centers=[Vector(p[:3]) for p in path]
    colors=[rgb(c) for c in col.split()]
    start=len(V)
    for i,(_,_,_,w,h) in enumerate(path):
        u=i/(len(path)-1)
        f=u*(len(colors)-1)
        c=colors[int(f)].lerp(colors[min(int(f)+1,len(colors)-1)],f%1)
        tangent=(centers[min(i+1,len(path)-1)]-centers[max(i-1,0)]).normalized()
        if i==0:
            across=Vector(axis)
            if abs(across.dot(tangent))>.95:across=Vector((1,0,0))
        up=tangent.cross(across).normalized()
        across=up.cross(tangent).normalized()
        for j in range(n):
            a=2*pi*j/n-pi/2
            v=centers[i]+across*(max(.001,w)*cos(a))+up*(max(.001,h)*sin(a))
            V.append(v)
            C.append(tuple(c* (1 if body else .91+.09*sin(a)))+(1,))
            W.append(v.x if pin is None else pin)
        if i:
            for j in range(n):
                k=start+i*n
                F.append((k-n+j,k-n+(j+1)%n,k+(j+1)%n,k+j))
                M.append(mat)
                UV.append([tex(x,y) for x,y in [((i-1)/(len(path)-1),j/n),((i-1)/(len(path)-1),(j+1)/n),(u,(j+1)/n),(u,j/n)]])
    for ring,rev in [(start,True),(start+n*(len(path)-1),False)]:
        ids=list(range(n))[::-1] if rev else list(range(n))
        slot=code*2+int(rev)
        cx,cy=(slot%50+.5)*.02,(slot//50+.5)*.009
        for k in range(1,n-1):
            tri=[ids[0],ids[k],ids[k+1]]
            F.append(tuple(ring+j for j in tri));M.append(mat)
            UV.append([(cx+.008*cos(2*pi*j/n),cy+.004*sin(2*pi*j/n)) for j in tri])
def oval(pos,size,col,ang=(0,0,0),mat=1,n=12,pin=.7):
    r=Euler(ang).to_matrix()
    ps=[]
    for j in range(7):
        a=(j/6-.5)*pi
        p=Vector(pos)+r@Vector((size[0]*sin(a),0,0))
        ps.append((*p,size[1]*cos(a),size[2]*cos(a)))
    tube(ps,col,n,1,mat,r@Vector((0,1,0)),pin)
def head(ps,col,n=10,steps=3,mat=1,axis=(0,1,0)):
    tube(ps,col,n,steps,mat,axis,.70)
# Body centre follows the crest of a wave. The spiral tip breaks the silhouette.
def spine(x):
    return Vector((x,.135*sin((x-.35)*3.9),.095*sin((x-.37)*4.8)-.005))
def radius(x):return .049+.151*((x+1.44)/2.04)**.82
tube([(*spine(x),radius(x),radius(x)*1.04) for x in [-1.44+2.04*i/28 for i in range(29)]],"ffffff",24,2,0,body=True)
jade="09615c 0c9b86 99f7c0"
silk="087062 36c9ac e4ffe1"
bone="ae511d f6a536 fff0a1 fff5d6"
ivory="d8af76 fff4cf fffff1"
ink="102137"
# Swept, overlapping dorsal flame fins
for i in range(14):
    x=.37-i*.122
    p=spine(x);r=radius(x)
    def fin(t,h,w):
        q=p+Vector((-t*r,0,h*r))
        return (*q,w*r,.62*w*r)
    tube([fin(.05,.82,.25),fin(.32,1.13,.31),fin(.79,1.36,.21),fin(1.23,1.4,.012)],"ba5723 fcc13b fff5b6",8,pin=x)
# Willow tail
p=spine(-1.33)
for i in [-1,0,1]:
    tube([(p.x+.014*i,p.y+.018*i,p.z,.054,.044),(-1.46,p.y+i*.06,p.z+.025,.061,.047),(-1.58,p.y+i*.096,p.z+.09+.055*i,.044,.035),(-1.69+.05*abs(i),p.y+i*.125,p.z+.18+.086*i-.06*abs(i),.002,.002)],bone if i==0 else silk,10,3,pin=-1.29)
# Hocks, wrists, three curled digits and separate talons
for s in [-1,1]:
    for x,d in [(.285,1),(-.73,-1)]:
        p=spine(x)
        def leg(dx,y,z,r):return (x+d*dx,p.y+s*y,p.z+z,r)
        tube([leg(0,.06,0,.094),leg(-.045,.16,-.045,.085),leg(-.12,.232,-.084,.06),leg(-.037,.28,-.124,.045),leg(.02,.32,-.151,.064),leg(.065,.354,-.154,.045),leg(.094,.353,-.153,.013)],jade,11,3,axis=(0,0,1),pin=x)
        tube([leg(-.014,.104,.026,.038),leg(-.09,.168,.011,.05),leg(-.16,.203,.017,.031),leg(-.227,.238,.069,.002)],bone,8,2,2,(0,0,1),pin=x)
        for j in [-1,0,1]:
            tube([leg(.035,.336+.026*j,-.149+.006*j,.024),leg(.087,.345+.046*j,-.152,.024),leg(.128-.018*abs(j),.36+.05*j,-.17,.022)],silk,8,pin=x)
            tube([leg(.114-.018*abs(j),.358+.05*j,-.163,.016),leg(.145-.018*abs(j),.361+.05*j,-.182,.014),leg(.151-.02*abs(j),.36+.05*j,-.217,.0015)],ivory,8,pin=x,mat=2)
# Facial planes: brow dome, pinched bridge and broad muzzle
head([(.32,0,.035,.038,.05),(.46,0,.035,.213,.217),(.66,0,.06,.291,.251),(.83,0,.053,.26,.208),(.97,0,.029,.183,.129),(1.11,0,.026,.16,.099),(1.203,0,.039,.169,.086),(1.25,0,.04,.032,.037)],"05394a 047571 20ac8e 69d5a6",22,3)
# Gape and smiling jaw
head([(.62,0,-.073,.13,.075),(.86,0,-.082,.227,.079),(1,0,-.128,.174,.069),(1.17,0,-.116,.142,.056),(1.258,0,-.084,.075,.018)],"34122c 701837 411325",16)
head([(.63,0,-.121,.089,.042),(.81,0,-.153,.217,.07),(.984,0,-.203,.187,.063),(1.158,0,-.187,.151,.047),(1.252,0,-.124,.084,.027),(1.26,0,-.107,.043,.012)],"bf8b4c ffe4aa fff6d3",18)
head([(.73,0,-.037,.14,.077),(.889,0,-.021,.235,.064),(1.007,0,-.015,.203,.071),(1.173,0,-.008,.199,.064),(1.279,0,.006,.125,.052),(1.29,0,.01,.04,.024)],"ce9448 ffe4a5 fff5d4",18)
oval((1.207,0,.079),(.111,.169,.076),"085156 198576",n=16)
for s in (-1,1):
    oval((1.276,s*.081,.118),(.036,.032,.013),ink,(0,.6,0))
    # Gold forked antlers, cream tips
    head([(.61,s*.161,.19,.083),(.53,s*.205,.33,.063),(.372,s*.25,.403,.046),(.24,s*.276,.446,.033),(.092,s*.292,.541,.001)],bone,12,3,2)
    head([(.355,s*.25,.39,.035),(.334,s*.255,.505,.024),(.355,s*.244,.573,.002)],bone,9,3,2)
    head([(.513,s*.196,.301,.037),(.451,s*.15,.409,.022),(.399,s*.126,.455,.001)],bone,8,3,2)
    # Flared cheek fins, streaming mane
    for j,(z,dx,y) in enumerate([(.19,.04,.23),(.093,-.064,.35),(-.015,-.032,.405),(-.11,.102,.36),(-.165,.244,.277)]):
        head([(.735,s*.15,z*.68,.066,.083),(.54,s*.264,z,.081,.094),(.36,s*y,z+.048,.058,.048),(dx+.16,s*(y+.046),z+.085,.036,.042),(dx,s*(y+.087),z+.173,.001,.001)],silk if j%2==0 else "095052 047777 42dfbc",9,2)
    head([(.75,s*.226,.055,.036),(.60,s*.31,.127,.062),(.45,s*.4,.192,.049),(.328,s*.441,.305,.001)],bone,10)
    # Eye rim, iris, pupils and catchlights
    for center,size,col,m in [((.872,.213,.129),(.13,.057,.102),ink,1),((.891,.232,.131),(.103,.054,.078),"fff2c3",1),((.918,.251,.135),(.071,.035,.076),"ad401a f9a726",3),((.934,.261,.138),(.048,.03,.061),"10182a",3),((.945,.272,.171),(.016,.012,.016),"ffffff",3)]:
        oval((center[0],s*center[1],center[2]),size,col,(s*.37,0,-s*.52),m,12)
    head([(.996,s*.145,.167,.031),(.9,s*.21,.221,.048),(.798,s*.257,.257,.045),(.656,s*.326,.275,.02),(.569,s*.342,.336,.001)],bone,11)
    # Facial frills and ivory teeth
    head([(.939,s*.182,.018,.032),(.799,s*.239,.011,.034),(.684,s*.296,.044,.039),(.49,s*.351,.041,.001)],ivory,10)
    for x,y,z,length in [(1.16,.147,-.038,.098),(1.056,.164,-.049,.061),(.982,.177,-.046,.066)]:
        head([(x,s*y,z,.028),(x-.008,s*y,z-.045,.017),(x-.042,s*y,z-length,.001)],ivory,8,2,2)
    head([(1.215,s*.106,-.155,.017),(1.218,s*.121,-.122,.013),(1.212,s*.131,-.092,.001)],ivory,8,2,2)
    # Long continuous whiskers curling back into the slipstream
    head([(1.166,s*.15,.022,.022),(1.172,s*.276,.005,.02),(1.031,s*.417,-.026,.016),(.884,s*.487,-.009,.014),(.742,s*.53,.036,.012),(.631,s*.554,.035,.009),(.572,s*.574,.087,.006),(.612,s*.572,.155,.001)],"b9671a ffc254 fff6c4",8,4,2,(0,0,1))
# Flame crown and central gem
for i in [-1,0,1]:
    head([(.779,i*.068,.213,.067),(.641,i*.089,.298,.07),(.503,i*.088,.342,.053),(.36,i*.105,.368,.04),(.234,i*.097,.437-.084*abs(i),.001)],silk,10)
oval((.827,0,.261),(.118,.079,.031),bone,(0,.42,0),2)
oval((.848,0,.277),(.079,.049,.029),"9c1332 ff6949",(0,.42,0),3)

mesh=bpy.data.meshes.new("Jade tide")
mesh.from_pydata(V,[],F)
mesh.update()
assert not mesh.validate()
uv=mesh.uv_layers.new(name="Atlas")
color=mesh.color_attributes.new(name="Paint",type="BYTE_COLOR",domain="POINT")
for c,v in zip(color.data,C): c.color_srgb=v
for poly,coords in zip(mesh.polygons,UV):
    poly.use_smooth=True
    for k,v in zip(poly.loop_indices,coords):uv.data[k].uv=v
obj=bpy.data.objects.new("Long Ngoc",mesh)
S.collection.objects.link(obj)
for name,r in [('Fish scale',.59),('Jade mane',.69),('Antler ivory',.49),('Iris',.24)]:
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m.use_backface_culling=True
    mesh.materials.append(m)
    sh=m.node_tree.nodes.get('Principled BSDF')
    sh.inputs['Roughness'].default_value=.72 if clay else r
    if clay:sh.inputs['Base Color'].default_value=(.56,.56,.56,1)
    else:
        colorNode=m.node_tree.nodes.new('ShaderNodeVertexColor')
        colorNode.layer_name='Paint'
        m.node_tree.links.new(colorNode.outputs['Color'],sh.inputs['Base Color'])
for poly,i in zip(mesh.polygons,M):poly.material_index=i
if not clay: exec(compile((base/"finish.py").read_text(encoding="utf-8-sig"),"finish.py","exec"))
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(base/"guardian.glb"),export_format='GLB',use_selection=True,export_vertex_color='NONE' if clay else 'ACTIVE',export_animation_mode='SCENE',export_anim_scene_split_object=False,export_frame_range=True,export_animations=not clay,export_yup=True)


if not clay and "--publish" in sys.argv:
    import shutil
    shutil.copyfile(base/"guardian.glb",base.parents[1]/"public/models/guardian.glb")
