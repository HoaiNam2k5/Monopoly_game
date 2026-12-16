"""Generate wildlife in Blender 5.3+. One vertex-colored mesh per moving part.
Local +X points forward, Z up. Coordinates in board cells.
"""
import bpy, json, struct
from math import sin, cos, pi
from mathutils import Vector, Euler
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / "public/models"
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.frame_start = 1
scene.render.fps = 24
mat = bpy.data.materials.new("Candy enamel")
mat.use_nodes = True
tree = mat.node_tree
shader = tree.nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value = .38
color = tree.nodes.new("ShaderNodeVertexColor")
color.layer_name = "Candy"
tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
white, black, gold, blush = "FFFAE6","231745","FFB528","FF768E"
teal, jade, mint = "087B75","1ACA92","87FFE5"
ocean, blue, sky, violet = "325BCF","529AFF","93F5FF","927AFF"

class Part:
    def __init__(self, name, pivot=(0,0,0)):
        self.name, self.pivot = name, Vector(pivot)
        self.points, self.faces, self.colors = [], [], []

    def oval(self, col, center, size, angle=(0,0,0), detail=10, taper=0):
        # latitude rings, top/bottom fans and optional tapered tip.
        rot = Euler(angle).to_matrix()
        n = detail
        h = detail//2
        offset = len(self.points)
        rgba = tuple(int(col[i:i+2],16)/255 for i in (0,2,4)) + (1,)
        for i in range(h+1):
            lat = pi*i/h - pi/2
            for j in range(n if 0<i<h else 1):
                lon = j*2*pi/n
                r = cos(lat)*(1-taper*sin(lat))
                v = Vector((size[0]*r*cos(lon),size[1]*r*sin(lon),size[2]*sin(lat)))
                self.points.append(rot@v + Vector(center)-self.pivot)
                self.colors.append(rgba)
        for j in range(n):
            a = offset+1+j
            b = offset+1+(j+1)%n
            self.faces.append((offset,b,a))
            for i in range(h-2):
                self.faces.append((a,b,b+n,a+n))
                a,b = a+n,b+n
            self.faces.append((a,b,len(self.points)-1))
        return self

    def finish(self, axis=None, amplitude=0, phase=0, bias=0):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points,[],self.faces)
        colors = mesh.color_attributes.new(name="Candy",type="BYTE_COLOR",domain="POINT")
        for c,v in zip(colors.data,self.colors): c.color_srgb = v
        mesh.materials.append(mat)
        mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
        mesh.update()
        obj = bpy.data.objects.new(self.name,mesh)
        obj.location = self.pivot
        collection.objects.link(obj)
        if axis is not None:
            for k in range(17):
                frame=1+round((scene.frame_end-1)*k/16)
                obj.rotation_euler[axis]=bias+amplitude*sin(2*pi*k/16+phase)
                obj.keyframe_insert('rotation_euler',frame=frame)
            obj.animation_data.action.name=self.name+" motion"
        return obj

def begin(name,period=48):
    global collection
    scene.frame_end=1+period
    collection=bpy.data.collections.new(name)
    scene.collection.children.link(collection)
    scene.frame_set(1)

def export(index):
    name=collection.name
    scene.frame_set(1)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in collection.objects: obj.select_set(True)
    path=out/(name+".glb")
    bpy.ops.export_scene.gltf(filepath=str(path),export_format="GLB",use_selection=True,
        export_vertex_color="ACTIVE",export_animation_mode="SCENE",export_anim_scene_split_object=False,
        export_animations=name!="lantern",export_frame_range=True,export_yup=True)
    raw=path.read_bytes()
    doc=json.loads(raw[20:20+struct.unpack_from("<I",raw,12)[0]])
    assert doc.get('materials') and all("COLOR_0" in p["attributes"] for m in doc["meshes"] for p in m["primitives"])
    clips=[(c["name"],len(c["channels"])) for c in doc.get("animations",[])]
    assert name=="lantern" or clips
    print("VALIDATED",name,len(raw),len(doc['meshes']),clips)
    # Spread collections in the source gallery only after GLB export.
    for obj in collection.objects: obj.location.y+=index*2.5

begin("whale",64)
p=Part("Nova whale")
p.oval(ocean,(.16,0,0),(.71,.46,.46),detail=22)
p.oval(sky,(.2,0,-.135),(.67,.448,.36),detail=20)
p.oval(white,(.23,0,-.2),(.63,.416,.30),detail=18)
p.oval(blue,(-.43,0,0),(.46,.27,.26),detail=16)
p.oval(violet,(-.27,0,.31),(.09,.045,.18),(0,-.55,0))
for s in (-1,1):
    p.oval(black,(.58,s*.327,.065),(.096,.087,.106),detail=14)
    p.oval(white,(.624,s*.38,.115),(.032,)*3)
    p.oval(blush,(.53,s*.375,-.055),(.073,.035,.04))
    f=Part("Whale flipper "+str(s),(.04,s*.31,-.06))
    f.oval(blue,(-.04,s*.51,-.07),(.17,.36,.065),(0,0,.39*s),14)
    f.oval(sky,(-.14,s*.75,-.07),(.11,.134,.055),(0,0,.39*s))
    f.finish(0,.29*s)
for i in range(7):
    p.oval(white if i%2 else gold,(.54-i*.117,.095*sin(i*1.9),.395-.053*abs(i-3)),(.034,)*3)
p.oval(black,(.85,0,-.095),(.021,.138,.024))
p.finish()
f=Part("Whale flukes",(-.65,0,0))
f.oval(ocean,(-.845,0,.037),(.29,.14,.13),(0,.2,0))
for s in (-1,1):
    f.oval(violet,(-1.12,s*.186,.1),(.14,.32,.067),(0,.14,.69*s),16)
    f.oval(sky,(-1.255,s*.35,.12),(.088,.114,.048),(0,.14,.69*s))
f.finish(1,.42)
export(0)

begin("guardian",54)
p=Part("Jade guardian face",(.72,0,0))
p.oval(teal,(.56,0,.015),(.3,.37,.36),detail=16)
p.oval(jade,(.79,0,.012),(.38,.332,.335),detail=20)
p.oval(white,(1.015,0,-.039),(.325,.245,.19),detail=16)
p.oval(mint,(1.19,0,.05),(.156,.204,.116),detail=14)
for s in (-1,1):
    p.oval(black,(1.265,s*.09,.129),(.034,.027,.028))
    p.oval(white,(.975,s*.25,.14),(.112,.091,.119))
    p.oval(black,(1.01,s*.287,.152),(.087,.064,.09))
    p.oval(white,(1.041,s*.321,.196),(.028,)*3)
    p.oval(gold,(.93,s*.249,.25),(.153,.043,.046),(0,.27,0))
    p.oval(mint,(.59,s*.342,.13),(.092,.205,.065),(.42*s,0,.65*s),12)
    p.oval(gold,(.536,s*.185,.37),(.08,.076,.26),(.0,-.85,0),12,.49)
    p.oval(gold,(.565,s*.18,.47),(.045,.045,.132),(0,-.13,0),10,.56)
    p.oval(gold,(1.068,s*.342,.04),(.023,.22,.022),(.18*s,.0,-.46*s))
    p.oval(gold,(1.09,s*.54,.115),(.023,.141,.024),(.29*s,0,.62*s))
p.oval(gold,(.845,0,.302),(.09,.078,.07))
p.finish(2,.14)
for i in range(10):
    x=.43-i*.195
    j=Part("Jade spine %02d"%i,(x+.1,0,0))
    r=.237-i*.016
    j.oval(jade if i%2 else teal,(x,0,0),(.21,r,r),detail=14)
    j.oval(mint,(x,0,-r*.52),(.175,r*.87,r*.62))
    j.oval(gold,(x-.043,0,r),(.06,.052,.12-i*.005),(0,-.78,0),10,.48)
    for s in (-1,1):
        if i in (1,5):
            j.oval(jade,(x+.05,s*.24,-.065),(.068,.169,.08),(.16*s,0,-.42*s))
            j.oval(gold,(x+.104,s*.36,-.085),(.096,.068,.064))
        if i==9:
            j.oval(gold,(x-.17,s*.056,.04),(.223,.057,.057),(0,.16,-s*.29))
    obj=j.finish(2,.24,-.63*i)
    for k in range(17):
        obj.location.y=(.09+i*.013)*sin(k*pi/8-i*.63)
        obj.location.z=.044*cos(k*pi/8-i*.63)
        obj.keyframe_insert("location",frame=1+round(k*54/16))
export(1)

for idx, name in enumerate(("butterfly","bird")):
    begin(name,16 if not idx else 28)
    p=Part(name+" body")
    p.oval(black if not idx else violet,(0,0,0),(.24,.065,.065))
    if idx:p.oval(gold,(.247,0,.013),(.06,.023,.025))
    p.finish()
    for s in (-1,1):
        f=Part(name+" wing "+str(s))
        if idx:
            f.oval(violet,(-.015,s*.228,0),(.103,.291,.046),(.0,0,.42*s))
            f.oval(white,(-.1,s*.444,0),(.051,.106,.031),(.0,0,.42*s))
        else:
            for x,c,r in ((.1,"FF779C",.22),(-.132,"FFB53A",.17)):
                f.oval(c,(x,s*r,0),(.143,r,.042),(0,0,-x*3.7*s))
                f.oval(white,(x*1.42,s*r*1.25,.033),(.044,.048,.016))
        f.finish(0,.68*s,0,.25*s)
    export(2+idx)

begin("lantern")
p=Part("Silk lantern",(0,0,.32))
p.oval("FF471D",(0,0,0),(.215,.215,.28),detail=16)
for s in (-1,1):
    p.oval(gold,(0,0,s*.262),(.108,.108,.042))
for i in range(10):
    a=i*pi/5
    p.oval("FF9B21",(.15*cos(a),.15*sin(a),0),(.073,.022,.19),(0,0,a))
p.oval(gold,(0,0,-.36),(.034,.034,.105))
p.finish()
export(4)
scene.frame_end=65
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(root/"blender/creatures.blend"))
