"""Король Сонячного. З кореня проєкту
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/character-lab/build_king.py
"""

from math import sin, cos, pi
from pathlib import Path
import runpy

import bpy
from mathutils import Vector

LAB = Path(__file__).resolve().parent
cast = runpy.run_path(str(LAB / 'build_cast.py'))
Sculpt = cast['Sculpt']
OUT = cast['OUT']

GOLD, LIGHT, AMBER = 'ffb522', 'ffe477', 'bd5a14'
RUBY, AQUA = 'fc2751', '28ebdc'
VELVET, PLUM, TRIM = 'b61746', '4b123e', 'ed3452'
INK, NIGHT, FUR = '221a36', '38295f', 'fff3d3'
SKIN, SHADOW, HAIR = '80c84f', '39935c', '18313b'


class King(Sculpt):
    def __init__(self,lod):
        super().__init__(False,lod)
        self.skin = SKIN

    def jewel(self, x, y, z, r, color, joint, sign=1):
        # Подвійна ромбічна оправа. Темні й світлі грані каменю читаються
        # без текстури та без окремого шейдера коштовностей.
        outline = [(x, z+r), (x+.79*r, z), (x,z-r), (x-.79*r,z)]
        self.patch(outline, y, .49*r, GOLD, joint)
        first = len(self.v)
        for i,(u,v) in enumerate(outline):
            self.vertex((x+.73*(u-x),y+sign*.25*r,z+.73*(v-z)),color,joint,[1,.65,.28,.46][i])
        self.vertex((x+.09*r,y+sign*.56*r,z+.15*r),color,joint,1)
        for i in range(4):
            self.f.append((first+i,first+(i+1)%4,first+4))
        if self.lod == 0:
            self.oval((x+.12*r,y+sign*.52*r,z+.25*r),(.1*r,.07*r,.14*r),'ffffff',joint,6,3)

    def face(self):
        # Широка щелепа, випнуті вилиці й нахмурений погляд.
        self.rings([(0,.079,1.609,.124,.106,.61),(0,.08,1.647,.198,.183),
                    (0,.056,1.724,.253,.227),(0,.024,1.808,.285,.248),
                    (0,.006,1.893,.278,.264),(0,-.013,1.982,.272,.256),
                    (0,-.026,2.047,.232,.235),(0,-.013,2.12,.161,.148)],
                   SKIN,'head',(24,16,10),.8,(range(8),[0,1,2,3,5,6,7],[0,2,4,5,7]))
        self.oval((0,.279,1.73),(.112,.044,.069),'45172d',sides=(16,10,5),levels=(7,5,3))
        self.oval((0,.315,1.704),(.06,.014,.026),'d64a5d',sides=(10,6,0),levels=(5,3,0))
        for s in (-1,1):
            self.oval((.282*s,0,1.838),(.064,.062,.088),SKIN,sides=(10,8,6),levels=(6,4,3))
            self.oval((.298*s,.052,1.841),(.036,.024,.048),SHADOW,sides=(8,6,0),levels=(5,3,0))
            if self.lod < 2:
                self.oval((.307*s,.028,1.774),(.029,.031,.033),LIGHT,sides=(9,7,0),levels=(5,3,0))
            x = .113*s
            self.oval((x,.245,1.919),(.091,.062,.094),'ffe473',sides=(16,10,5),levels=(9,6,4))
            self.oval((x-.013*s,.298,1.912),(.051,.023,.062),'cb1b2e',sides=(12,8,5),levels=(7,5,3))
            self.oval((x-.013*s,.317,1.912),(.029,.014,.042),'5b1027',sides=(10,6,0),levels=(5,4,0))
            self.oval((x-.013*s+.009,.328,1.931),(.012,.008,.015),'fffada',sides=(7,5,0),levels=(4,3,0))
            self.patch([(s*u,h) for u,h in [(.014,1.966),(.056,1.953),(.19,2.003),(.235,2.054),
                        (.137,2.038),(.018,2.004)]],.269,.066,HAIR,'head')
            self.bar((s*.055,.318,1.705),(.043,.024,.045),FUR,'head',.006*s)
            # Закручені вуса — дві рельєфні половини від носа до щік.
            self.patch([(s*u,h) for u,h in [(.0,1.799),(.044,1.771),(.106,1.753),(.172,1.76),
                        (.217,1.789),(.23,1.837),(.185,1.804),(.14,1.794),(.055,1.832),(.016,1.828)]],
                       .303,.073,HAIR,'head')
            if self.lod < 2:
                self.oval((s*.091,.335,1.797),(.053,.016,.019),'295153',sides=(8,5,0),levels=(4,3,0))
        self.oval((0,.303,1.843),(.064,.059,.046),'65b344',sides=(12,8,5))
        self.oval((0,-.095,1.96),(.297,.207,.19),HAIR,sides=(18,12,8))
        for s in (-1,1):
            self.oval((s*.257,-.012,1.965),(.045,.126,.118),HAIR,sides=(9,6,5),levels=(5,4,3))

    def hair_and_hat(self):
        # Цілісна золота стінка з вісьмома зубцями і темним внутрішнім ободом.
        self.oval((0,-.026,2.14),(.244,.237,.146),VELVET,sides=(18,12,8),levels=(7,5,4))
        self.band((0,-.018,2.105),(.273,.269,.079),AMBER,'head',(24,16,8))
        self.band((0,-.018,2.132),(.284,.276,.066),GOLD,'head',(24,16,8))
        self.band((0,-.018,2.066),(.291,.284,.021),LIGHT,'head',(24,16,8))
        base = len(self.v)
        for i in range(16):
            a = i*pi/8
            peak = i%2 == 0
            h = 2.355 if peak else 2.202
            if i==0:
                h += .038
            for radius, level, color in [(.269,2.157,GOLD),(.325 if peak else .301,h,LIGHT),
                                         (.292 if peak else .27,h,GOLD),(.249,2.157,AMBER)]:
                self.vertex((radius*sin(a),radius*cos(a)-.018,level),color,'head')
        for i in range(16):
            prev, nex = base+4*i, base+4*((i+1)%16)
            for k in range(4):
                j=(k+1)%4
                self.f.append((prev+k,nex+k,nex+j,prev+j))
            if i%2==0 and self.lod < 2:
                a = i*pi/8
                self.oval((.308*sin(a),.308*cos(a)-.018,2.354+(.038 if i==0 else 0)),
                          (.029,.029,.03),LIGHT,sides=(8,6,0),levels=(5,3,0))
            if i%2==0 and i not in (0,8):
                a = i*pi/8
                self.oval((.279*sin(a),.279*cos(a)-.018,2.14),(.039,.039,.043),
                          AQUA if i%4 else RUBY,sides=(8,6,4),levels=(5,4,3))
        self.jewel(0,.271,2.178,.104,RUBY,'head')
        self.jewel(0,-.301,2.16,.071,AQUA,'head',-1)

    def cloak(self):
        # Два шари тканини на одній кістці. Низ відхилений від підошов.
        n = self.tier((28,20,8))
        base = len(self.v)
        rows = [(.24,.587,-.604,.075,GOLD),(.317,.575,-.594,.074,LIGHT),
                (.342,.558,-.582,.073,VELVET),(.963,.497,-.44,.038,VELVET),
                (1.423,.476,-.418,.029,TRIM),(1.61,.375,-.273,.014,VELVET)]
        for inner in (False,True):
            for z,w,d,r,shade in rows:
                for i in range(n+1):
                    t = 2*i/n-1
                    wave = -cos(t*pi*(5 if self.lod < 2 else 3))
                    x = t*w
                    y = d+.215*t*t+r*wave+(.031 if inner else 0)
                    border = GOLD if i in (0,n) else shade
                    self.vertex((x,y,z+.055*t*t+.016*wave), PLUM if inner else border, 'torso', .88-.12*wave)
        stride=n+1
        size=stride*len(rows)
        for j in range(len(rows)-1):
            for i in range(n):
                p=base+j*stride+i
                for off in (0,size):
                    q=p+off
                    self.f.append((q,q+1,q+stride+1,q+stride))
            for i in [0,n]:
                q=base+j*stride+i
                self.f.append((q,q+stride,q+stride+size,q+size))
        for p in (base,base+size-stride):
            for i in range(n):
                q=p+i
                self.f.append((q,q+1,q+1+size,q+size))
        self.jewel(0,-.467,1.278,.145,AQUA,'torso',-1)

    def clothing(self):
        self.cloak()
        # Суцільний камзол щільно заходить на широкі штани.
        self.rings([(0,0,.77,.3,.198),(0,0,.865,.365,.255),(0,0,1.067,.364,.266)],
                   NIGHT,'torso',(18,12,8),.76)
        self.rings([(0,.03,.852,.382,.301),(0,.038,.915,.415,.319),
                    (0,.046,1.029,.412,.362),(0,.055,1.177,.441,.388),
                    (0,.048,1.342,.449,.367),(0,.022,1.498,.454,.316),
                    (0,0,1.589,.403,.266),(0,0,1.655,.233,.168)],
                   '663788','torso',(24,16,10),.87,(range(8),[0,1,2,3,5,7],[0,2,3,5,7]))
        self.band((0,.038,.898),(.423,.333,.028),GOLD,sides=(20,14,7))
        self.band((0,.041,1.005),(.426,.366,.069),INK,sides=(20,14,7))
        self.bar((0,.409,1.009),(.222,.059,.137),GOLD)
        self.bar((0,.439,1.009),(.179,.021,.103),PLUM)
        self.jewel(0,.451,1.009,.068,RUBY,'torso')
        self.rings([(0,.408,1.047,.067,.039),(0,.419,1.177,.069,.049),
                    (0,.383,1.352,.076,.056),(0,.295,1.536,.113,.046)],
                   PLUM,'torso',(12,8,5),.5)
        for i in range(3):
            self.oval((0,.47-i*.017,1.118+i*.094),(.031,.024,.032),LIGHT,'torso',(10,7,4),(5,4,3))
        # Горностаєвий комір, м'які складки та центральна брошка.
        self.band((0,0,1.598),(.339,.268,.086),FUR,sides=(20,14,7))
        for s in (-1,1):
            self.rings([(s*.27,.276,.9,.099,.063),(s*.307,.332,1.15,.095,.073),
                        (s*.336,.304,1.356,.109,.075),(s*.35,.17,1.565,.139,.148)],
                       VELVET,'torso',(12,9,6),.77)
            self.rings([(s*.214,.348,.892,.019,.027),(s*.23,.392,1.153,.023,.047),
                        (s*.246,.35,1.344,.027,.039),(s*.283,.211,1.546,.033,.078)],
                       GOLD,'torso',(9,7,5))
            self.rings([(s*.041,.326,1.386,.055,.046),(s*.119,.326,1.447,.127,.096),
                        (s*.245,.253,1.532,.143,.114),(s*.35,.133,1.62,.147,.162),
                        (s*.364,.057,1.705,.124,.141)],FUR,'torso',(14,10,5))
            if self.lod < 2:
                for i in range(3):
                    self.oval((s*(.128+i*.09), [.419,.369,.305][i],1.463+i*.069),
                              (.015,.015,.029),INK,'torso',(7,5,0),(5,3,0))
        self.jewel(0,.438,1.438,.122,AQUA,'torso')

    def arm(self, side, sign):
        x=sign*.497
        arm, elbow = 'arm'+side, 'elbow'+side
        self.rings([(x,0,.976,.125,.129),(x,0,1.083,.144,.146),
                    (x,0,1.158,.136,.136),(x,0,1.22,.121,.137),
                    (x,0,1.27,.13,.14),(x,0,1.39,.152,.156),(x,0,1.536,.142,.149)],
                   NIGHT,(arm,elbow,1.22,.213),(16,10,5),.91,
                   (range(7),[0,1,3,4,6],[0,2,3,5,6]))
        self.rings([(x,0,1.328,.153,.161),(x,0,1.406,.165,.172),
                    (x-.012*sign,0,1.529,.148,.154),(x-.053*sign,0,1.61,.129,.124),
                    (x-.084*sign,0,1.66,.111,.112)],
                   VELVET,arm,(16,10,5),.91,(range(5),[0,2,3,4],[0,2,4]))
        self.band((x,0,1.368),(.176,.177,.033),GOLD,arm,(16,10,5))
        self.band((x,0,1.058),(.158,.161,.088),AMBER,elbow,(16,10,5))
        self.band((x,0,1.082),(.167,.165,.044),LIGHT,elbow,(16,10,5))
        self.band((x,0,.997),(.166,.167,.046),FUR,elbow,(16,10,5))
        self.oval((x,0,.899),(.153,.151,.154),SKIN,elbow,(14,9,5),(8,5,4))
        self.oval((x-.118*sign,.081,.922),(.076,.073,.109),SKIN,elbow,(10,7,4),(6,4,3),lean=.032*sign)
        if self.lod < 2:
            for i in range(4):
                self.oval((x+.036*sign,.097-i*.064,.803+.016*abs(i-1)),
                          (.099,.044,.069),SKIN,elbow,(10,6,0),(6,4,0),lean=.018*sign)
            self.band((x+.061*sign,.031,.78),(.045,.044,.036),GOLD,elbow,(9,6,0))
        # Еполети залишаються на плечах під час замаху.
        self.rings([(x*.96,0,1.457,.182,.194),(x*.96,0,1.518,.215,.222),
                    (x*.96,0,1.62,.195,.205),(x*.96,0,1.67,.119,.133)],PLUM,'torso',(14,10,5))
        self.band((x*.96,0,1.561),(.22,.225,.039),GOLD,'torso',(16,10,5))
        self.jewel(x*.96,.228,1.569,.077,RUBY,'torso')

    def leg(self, side, sign):
        x=.199*sign
        leg,knee,foot='leg'+side,'knee'+side,'foot'+side
        self.rings([(x,0,.143,.123,.123),(x,-.014,.262,.137,.151),
                    (x,-.012,.389,.136,.145),(x,0,.454,.128,.139),
                    (x,.011,.53,.136,.153),(x,.005,.626,.148,.154),
                    (x,0,.783,.171,.194),(x-.01*sign,0,.947,.184,.198)],
                   NIGHT,(leg,knee,.53,.223),(16,10,5),.9,(range(8),[0,2,3,4,5,7],[0,2,4,6,7]))
        self.band((x,0,.336),(.157,.17,.121),INK,knee,(14,9,5))
        self.band((x,0,.445),(.17,.18,.036),GOLD,knee,(14,9,5))
        self.jewel(x,.171,.379,.078,RUBY,knee)
        self.rings([(x,.061,0,.154,.218),(x,.061,.03,.163,.239),(x,.061,.067,.166,.231)],
                   '1a1025',foot,(16,10,8),.64)
        self.rings([(x,.06,.062,.157,.234),(x,.06,.137,.162,.236),
                    (x,.046,.179,.147,.207),(x,.003,.218,.14,.167),(x,0,.291,.136,.147)],
                   '442337',foot,(16,10,8),.72,(range(5),[0,1,2,4],[0,2,4]))
        self.band((x,.062,.061),(.166,.239,.018),AMBER,foot,(16,10,8),.64)
        self.oval((x,.221,.116),(.148,.096,.073),'783643',foot,(12,8,5),(5,4,3))
        if self.lod < 2:
            self.bar((x,.172,.204),(.145,.044,.038),GOLD,foot)


def export():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    actor = bpy.data.objects.new('king', bpy.data.armatures.new('kingRig'))
    bpy.context.scene.collection.objects.link(actor)
    bpy.context.view_layer.objects.active = actor
    actor.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for key, (parent, loc) in cast['pivots'](False, True).items():
        bone = actor.data.edit_bones.new(key)
        bone.head = loc
        bone.tail = Vector(loc)+Vector((0,0,.13))
        if parent:
            bone.parent = actor.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    paint = bpy.data.materials.new('kingPaint')
    if not paint.node_tree:
        paint.use_nodes = True
    nodes = paint.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .66
    color = nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Paint'
    paint.node_tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    for lod in range(3):
        model = King(lod).finish(actor,paint)
        bpy.ops.object.select_all(action='DESELECT')
        actor.select_set(True)
        model.select_set(True)
        output = OUT / f'king-{lod}.glb'
        bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', use_selection=True,
            export_animations=False, export_texcoords=False, export_vertex_color='ACTIVE',
            export_all_vertex_colors=False, export_yup=True, export_skins=True)
        model.hide_render = lod > 0
        model.hide_set(lod > 0)
        print(f'king LOD{lod}: {len(model.data.polygons)} triangles, {len(model.data.vertices)} vertices, {output.stat().st_size} bytes')
    bpy.ops.object.select_all(action='DESELECT')
    actor.select_set(True)
    bpy.context.view_layer.objects.active = actor
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space=area.spaces.active
            space.shading.type='SOLID'
            space.shading.color_type='VERTEX'
            space.overlay.show_overlays=False
            space.region_3d.view_distance = 4.29
            space.region_3d.view_location = (0,0,1.211)
            space.region_3d.view_rotation = Vector((1.2,-4,-.54)).to_track_quat('-Z','Y')
            space.region_3d.view_perspective='PERSP'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(LAB / 'king.blend'),compress=True)


if __name__ == '__main__':
    export()
