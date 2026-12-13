"""Персонажі для сцени «Сонячне». Запустити з кореня проєкту
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/character-lab/build_cast.py
"""

from math import cos, sin, pi, copysign
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

LAB = Path(__file__).resolve().parent
OUT = LAB.parents[1] / 'assets' / 'cast'
OUT.mkdir(exist_ok=True, parents=True)
# У Blender +Y дивиться вперед. У грі це −Z. Голова, плечі й стегна збігаються
# з точками кріплень процедурних героїв. Зріст бігуна масштабує його group.
WHITE, INK, SOLE, GOLD = 'fff6dd', '162440', '111931', 'ffb32a'
BLUE, COBALT, SKY = '155ec4', '103a83', '3393e7'
ORANGE, RED, CHERRY = 'ff7517', 'ee2436', 'ad1731'
PANTS, HEM, LIME, MOSS = '303c60', '222e52', '96d65d', '5eb447'
SKIN, ROSE, HAIR, LOCK = 'ffba81', 'd98061', '402032', '673527'


def linear(color):
    return tuple(((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 3294.6 for v in bytes.fromhex(color))


def pivots(hero, tank):
    joints = {'body': (None, (0, 0, 0)), 'head': ('body', (0, 0, 1.74)),
              'torso': ('body', (0, 0, .95))}
    if hero:
        joints['pack'] = ('torso', (0, -.206, 1.57))
    for sign, side in [(-1, 'L'), (1, 'R')]:
        x = sign * (.497 if tank else .35 if hero else .295)
        joints['arm' + side] = ('body', (x, 0, 1.52))
        joints['elbow' + side] = ('arm' + side, (x, 0, 1.22))
        for name, parent, z in [('leg', 'body', .92), ('knee', 'leg' + side, .53), ('foot', 'knee' + side, .14)]:
            joints[name + side] = (parent, (sign * (.199 if tank else .14), 0, z))
    return joints


def power(x, exponent):
    return copysign(abs(x) ** exponent, x)


class Sculpt:
    """Замкнені перерізи. Кольори й ваги зберігаємо на тій самій вершині
    по обидва боки згину. Щільність сітки вибираємо окремо для кожної деталі."""

    def __init__(self, hero, lod):
        self.hero, self.lod = hero, lod
        self.v, self.f, self.c, self.w = [], [], [], []
        self.skin, self.hair = (SKIN, HAIR) if hero else (LIME, INK)

    def tier(self, values):
        return values[self.lod] if isinstance(values, tuple) else values

    def vertex(self, point, color, joint, shade=1):
        self.v.append(point)
        self.c.append(tuple(c * shade for c in linear(color)))
        if isinstance(joint, tuple):
            upper, lower, z, width = joint
            # 2 впливи з точною сумою після пакування у нормалізований байт.
            t = max(0, min(1, .5 + (z - point[2]) / width))
            weight = round(255 * t * t * (3 - 2 * t))
            self.w.append({upper: 255 - weight, lower: weight})
        else:
            self.w.append({joint: 255})

    def rings(self, rows, color, joint, sides=(12, 8, 6), exponent=1, names=None):
        # x, y, висота, півширина, півглибина. Від низу до верху.
        n = self.tier(sides)
        if not n:
            return
        if names:
            rows = [rows[i] for i in self.tier(names)]
        base = len(self.v)
        for k, row in enumerate(rows):
            x, y, z, rx, ry = row[:5]
            shade = row[5] if len(row) > 5 else (.8 if k == 0 else .92 if k == 1 else 1)
            for i in range(n):
                a = i * 2 * pi / n
                self.vertex((x + rx * power(cos(a), exponent), y + ry * power(sin(a), exponent), z),
                            color, joint, shade)
                if k:
                    p = base + (k - 1) * n
                    j = (i + 1) % n
                    self.f.append((p+i, p+j, p+j+n, p+i+n))
        self.f.extend([tuple(reversed(range(base, base+n))), tuple(range(len(self.v)-n, len(self.v)))])

    def oval(self, xyz, r, color, joint='head', sides=(10, 8, 6), levels=(6, 4, 3), lean=0):
        n = self.tier(levels)
        if not n or not self.tier(sides):
            return
        x, y, z = xyz
        rx, ry, rz = r
        rows = []
        for i in range(n):
            angle = (i / (n - 1) - .5) * 2.78
            v = sin(angle)
            rows.append((x + lean * v, y, z + v * rz, rx * cos(angle), ry * cos(angle), .91 + .09 * v))
        self.rings(rows, color, joint, sides)

    def band(self, xyz, r, color, joint='torso', sides=(12, 8, 6), exponent=.82):
        x, y, z = xyz
        rx, ry, rz = r
        self.rings([(x, y, z-rz, rx, ry), (x, y, z+rz, rx, ry)], color, joint, sides, exponent)

    def patch(self, points, y, depth, color, joint='torso'):
        # Рельєфна аплікація на сорочці, козирку чи рюкзаку.
        n = len(points)
        base = len(self.v)
        for offset in (-depth / 2, depth / 2):
            for x, z in points:
                self.vertex((x, y + offset, z), color, joint)
        self.f.extend([tuple(range(base, base+n)), tuple(reversed(range(base+n, base+2*n)))])
        for k in range(n):
            i, j = base+k, base+(k+1)%n
            self.f.append((i, i+n, j+n, j))

    def bar(self, xyz, size, color, joint='torso', slope=0):
        x, y, z = xyz
        rx, ry, rz = (v / 2 for v in size)
        self.patch([(x-rx, z-rz-slope), (x+rx, z-rz+slope),
                    (x+rx, z+rz+slope), (x-rx, z+rz-slope)], y, ry * 2, color, joint)

    def face(self):
        hero, lod = self.hero, self.lod
        s = self.skin
        # Щелепа, вилиці й чоло мають окремі профілі.
        self.rings([
            (0,.056,1.617,.069,.096,.68), (0,.058,1.642,.146,.155,.8),
            (0,.036,1.701,.215,.218), (0,.019,1.782,.262,.248),
            (0,.002,1.87,.283,.259), (0,-.013,1.96,.28,.266),
            (0,-.02,2.035,.25,.241), (0,-.02,2.09,.205,.211), (0,0,2.143,.107,.116)
        ], s, 'head', (24,16,10), .89, (range(9), [0,1,2,3,4,5,6,8], [0,2,4,5,7,8]))
        for side in (-1, 1):
            self.oval((.279*side,.0,1.84), (.059,.05,.083), s, sides=(10,6,5), levels=(6,4,3))
            self.oval((.298*side,.036,1.846), (.03,.022,.048), ROSE if hero else MOSS,
                      sides=(8,5,0), levels=(4,3,0))
            front = .249
            eye = .106*side
            wide = .073 if hero else .085
            self.oval((eye,front,1.918), (wide,.043,wide*1.12), WHITE, sides=(14,10,7), levels=(9,6,4))
            iris = .096*side
            if hero and lod < 2:
                self.oval((iris,.286,1.916), (.048,.019,.058), '973e21', sides=(12,8,0), levels=(6,4,0))
            pupil_y = .3 if hero and lod < 2 else .289
            self.oval((iris,pupil_y,1.918), (.035,.014,.047), '221c33', sides=(12,8,6), levels=(6,4,3))
            self.oval((iris+.014,pupil_y+.012,1.94), (.013,.009,.014), 'ffffff', sides=(8,5,0), levels=(5,3,0))
            if hero and lod == 0:
                self.oval((iris-.012,.314,1.901), (.006,.004,.006), 'ffe2a3', sides=6, levels=3)
                for i in range(3):
                    self.oval((side*(.136+i*.021),.243-i*.008,1.826-.01*(i%2)),
                              (.007,.006,.007), 'cf7150', sides=6, levels=3)
            # Широкі брови з клиноподібним кінцем.
            h = 2 if hero else 2.002
            arc = -.003 if hero else .06
            self.patch([(side*x, h+z) for x,z in [(.029,-arc/2),(.065,-arc/2-.006),(.164,arc/2),
                        (.193,arc/2-.018),(.175,arc/2+.023),(.13,arc/2+.03),(.034,.031-arc/2)]],
                       .281,.038,self.hair,'head')
        if hero:
            self.oval((0,.275,1.832), (.041,.045,.042), 'f59b6c', sides=(12,8,5))
            self.patch([(-.112,1.772),(-.083,1.721),(-.032,1.707),(.023,1.71),
                        (.081,1.733),(.109,1.782),(.043,1.766),(-.045,1.759)],.25,.042,'712834','head')
            self.patch([(-.09,1.764),(-.059,1.744),(.021,1.739),(.082,1.754),(.097,1.776),
                        (.018,1.762),(-.039,1.76)],.273,.009,WHITE,'head')
        else:
            self.oval((0,.257,1.762), (.131,.056,.104), '471934', sides=(14,10,6), levels=(7,5,3))
            for side in (-1, 1):
                self.bar((side*.051,.306,1.816), (.047,.027,.052), WHITE, 'head', side*.004)
            self.rings([(.049,.357,1.614,.02,.016),(.042,.357,1.631,.058,.031),
                        (.022,.347,1.685,.065,.044),(0,.31,1.732,.064,.043),(0,.285,1.752,.037,.021)],
                       'ff586e','head',(10,7,5))
            if lod == 0:
                self.oval((.021,.39,1.677),(.005,.007,.034),'c43461',sides=6,levels=4,lean=-.011)

    def hair_and_hat(self):
        if self.hero:
            self.oval((0,-.108,1.976),(.29,.215,.251),HAIR,sides=(16,10,8))
            for side in (-1,1):
                for i in range(3 if self.lod == 0 else 1):
                    self.oval((.251*side,.102-.085*i,1.986+.025*i),
                              (.034,.073,.135), LOCK if i % 2 else HAIR, lean=-.035*side,
                              sides=(9,6,5),levels=(5,4,3))
            self.rings([(0,-.017,2.03,.256,.267),(0,-.011,2.054,.302,.301),
                        (0,-.017,2.143,.299,.294),(0,-.028,2.219,.25,.26),
                        (0,-.037,2.26,.158,.169),(0,-.041,2.272,.071,.077)],
                       ORANGE,'head',(20,16,10),.87)
            self.band((0,-.036,2.276),(.047,.047,.015),INK,'head',(10,8,5))
            self.band((0,-.008,2.065),(.308,.303,.019),'d84816','head',(20,14,10))
            self.rings([(0,.275,2.042,.231,.16),(0,.264,2.058,.243,.177),(0,.258,2.079,.229,.166)],
                       ORANGE,'head',(18,12,8),.75)
            self.patch([(-.092,2.124),(0,2.198),(.092,2.124),(.061,2.096),(0,2.143),(-.06,2.096)],
                       .28,.026,WHITE,'head')
            self.bar((0,-.315,2.088),(.186,.029,.056),INK,'head')
            self.bar((-.031,-.332,2.088),(.052,.018,.052),GOLD,'head')
            if self.lod == 0:
                for side in (-1,1):
                    self.oval((.296*side,-.024,2.142), (.01,.014,.014),INK,sides=8,levels=4)
        else:
            # Ірокез відкинуто назад, вузол і кінці стрічки окремо читаються збоку.
            for i in range(4):
                y = .165-i*.114
                z = 2.019-i*.018
                rake = (i-1.5)*.043
                self.rings([(0,y,z,.082,.107), (rake*.3,y-.018,z+.111,.099,.098),
                            (rake*.7,y-.064,z+.185,.069,.061), (rake,y-.128,z+.245+(i%2)*.044,.009,.009)],
                           'ff6b20' if i%2 else 'f73a17','head',(9,7,4))
            self.oval((0,-.013,2.095),(.21,.249,.075),LIME,sides=(14,10,7),levels=(5,4,3))
            self.band((0,-.009,2.063),(.295,.293,.051),RED,'head',(18,14,9))
            self.band((0,-.009,2.069),(.298,.297,.017),WHITE,'head',(18,14,9))
            for side in (-1,1):
                self.rings([(side*.15,-.422,2+.051*side,.044,.035),
                            (side*.105,-.379,2.027+.047*side,.049,.093),
                            (side*.033,-.27,2.085,.054,.056)],RED,'head',(9,6,4))

    def clothing(self):
        hero, lod = self.hero, self.lod
        tone = BLUE if hero else RED
        w = 1 if hero else .84
        self.rings([(0,0,.852,.229,.173),(0,0,.91,.247,.184),
                    (0,0,1.02,.224,.182)], PANTS, 'torso', (14,10,7),.76)
        self.rings([(0,0,.983,.23*w,.169),(0,0,1.04,.26*w,.205),(0,.005,1.1,.246*w,.202),
                    (0,.018,1.19,.243*w,.195),(0,.015,1.377,.287*w,.229),
                    (0,0,1.494,.319*w,.213),(0,0,1.561,.302*w,.19),
                    (0,-.013,1.617,.197*w,.163),(0,0,1.635,.118,.121)],
                   tone,'torso',(16,12,8),.9,(range(9),[0,1,3,4,5,6,8],[0,2,5,8]))
        self.band((0,0,.984),(.259*w,.203,.049),INK,sides=(16,12,7))
        self.band((0,0,1.657),(.125,.122,.098),self.skin,sides=(14,10,7))
        self.band((0,0,1.618),(.183,.168,.044),COBALT if hero else CHERRY,sides=(16,12,7))
        if hero:
            self.bar((0,.211,.984),(.12,.052,.095),GOLD)
            self.bar((0,.239,.984),(.064,.021,.047),INK)
            self.bar((0,.218,1.215),(.042,.043,.384),INK)
            self.bar((0,.226,1.498),(.041,.054,.21),INK)
            self.bar((0,.257,1.537),(.062,.04,.085),GOLD)
            for side in (-1, 1):
                self.rings([(side*.192,.132,1.045,.047,.046),(side*.199,.171,1.278,.041,.046),
                            (side*.198,.184,1.417,.043,.039),(side*.187,.142,1.544,.047,.051),
                            (side*.166,.086,1.61,.053,.064),(side*.16,-.018,1.655,.051,.113)],
                           INK,'torso',(9,7,5),.64)
                self.bar((side*.198,.228,1.401),(.092,.04,.067),WHITE)
                self.bar((side*.143,.192,1.158),(.107,.036,.031), COBALT, slope=side*.035)
                self.bar((side*.166,-.138,1.564),(.088,.188,.107),INK)
                self.bar((side*.187,-.132,1.547),(.105,.068,.024),GOLD)
            self.bar((0,.253,1.392),(.344,.03,.044),INK)
            self.bar((0,.271,1.392),(.075,.03,.081),GOLD)
            self.rings([(0,-.285,1.024,.179,.088),(0,-.286,1.074,.232,.124),
                        (0,-.284,1.513,.222,.126),(0,-.274,1.583,.17,.106)],
                       '234746','pack',(16,12,8),.37)
            self.rings([(0,-.352,1.072,.174,.095),(0,-.352,1.112,.207,.129),
                        (0,-.352,1.365,.2,.129),(0,-.352,1.405,.169,.086)],
                       '65ad3c','pack',(16,12,8),.31)
            self.rings([(0,-.338,1.377,.203,.136),(0,-.338,1.404,.226,.159),
                        (0,-.318,1.532,.216,.147),(0,-.303,1.57,.196,.12)],
                       '84ca4b','pack',(16,12,8),.35)
            self.patch([(x*.036,1.225+z*.036) for x,z in [(-1,-3),(1,-3),(1,-1),(3,-1),(3,1),
                        (1,1),(1,3),(-1,3),(-1,1),(-3,1),(-3,-1),(-1,-1)]],-.485,.026,WHITE,'pack')
            self.bar((0,-.496,1.403),(.094,.049,.073),INK,'pack')
            self.bar((0,-.526,1.398),(.067,.017,.041),GOLD,'pack')
            if lod < 2:
                for side in (-1,1):
                    self.band((.212*side,-.289,1.211),(.056,.076,.094),'468444','pack',(10,7,5))
                    self.band((.212*side,-.289,1.287),(.057,.078,.018),GOLD,'pack',(10,7,5))
        else:
            self.patch([(-.086,1.47),(.109,1.47),(.109,1.413),(-.012,1.413),
                        (.076,1.188),(.009,1.188),(-.086,1.413)],.224,.056,WHITE)
            for side in (-1,1):
                self.bar((side*.212,.051,1.145),(.041,.1,.152),CHERRY,slope=side*.019)

    def arm(self, side, sign):
        hero, lod = self.hero, self.lod
        x = sign*(.35 if hero else .295)
        arm, elbow = 'arm'+side, 'elbow'+side
        joint = (arm, elbow, 1.22, .184)
        s = 1 if hero else .88
        # Згини проходять крізь неперервну сітку рукава чи відкритої руки.
        self.rings([(x,0,.992,.073*s,.074*s),(x,0,1.054,.085*s,.082*s),
                    (x+.011*sign,0,1.111,.097*s,.094*s),(x+.005*sign,0,1.17,.085*s,.084*s),
                    (x,-.013,1.22,.086*s,.089*s),(x,0,1.266,.091*s,.09*s),
                    (x,0,1.305,.098*s,.097*s),(x,0,1.39,.097*s,.097*s),
                    (x-.012*sign,0,1.5,.097*s,.097*s),(x-.024*sign,0,1.568,.073*s,.074*s)],
                   BLUE if hero else LIME,joint,(12,8,6),.95,
                   (range(10),[0,2,3,4,5,7,9],[0,2,4,6,9]))
        self.rings([(x,0,1.335,.11*s,.108*s), (x+.008*sign,0,1.429,.123*s,.132*s),
                    (x-.008*sign,0,1.536,.142*s,.145*s),(x-.026*sign,0,1.59,.131*s,.126*s),
                    (x-.05*sign,0,1.628,.076*s,.078*s)],
                   SKY if hero else RED,arm,(12,8,6),.91,(range(5),[0,1,2,4],[0,2,4]))
        self.band((x,0,1.344),(.12*s,.125*s,.028),COBALT if hero else WHITE,arm,(12,8,6))
        self.band((x,0,1.034),(.098*s,.096*s,.052),ORANGE if hero else RED,elbow,(12,8,6))
        if lod < 2:
            self.band((x,0,1.007),(.099*s,.097*s,.012),COBALT if hero else WHITE,elbow,(12,8,6))
        self.oval((x,0,.933),(.089,.104,.1),self.skin,elbow,(10,7,6),(6,4,3))
        self.oval((x-.068*sign,.068,.923),(.049,.041,.074),self.skin,elbow,(8,6,4),(5,4,3),lean=.016*sign)
        if lod < 2:
            for i in range(4):
                self.oval((x+.014*sign,.067-i*.046,.865+.014*abs(i-1)),
                          (.063,.026,.057),self.skin,elbow,(8,5,4),(5,3,3),lean=.014*sign)

    def leg(self, side, sign):
        hero, lod = self.hero, self.lod
        x = .14*sign
        leg, knee, foot = 'leg'+side, 'knee'+side, 'foot'+side
        shade = PANTS if hero else '203867'
        joint = (leg, knee, .53, .2)
        self.rings([(x,0,.128,.081,.083),(x,0,.235,.093,.092),
                    (x,-.018,.358,.102,.107),(x,-.012,.439,.088,.094),
                    (x,.003,.487,.09,.094),(x,.016,.53,.105,.114),
                    (x,.012,.578,.106,.114),(x,0,.665,.119,.124),
                    (x-.006*sign,0,.792,.125,.146),(x-.012*sign,0,.919,.132,.155),
                    (x-.018*sign,0,.952,.118,.122)],
                   shade,joint,(12,8,6),.91,
                   (range(11),[0,2,3,4,5,6,8,10],[0,2,5,7,10]))
        self.band((x,0,.224),(.101,.104,.039), HEM if hero else WHITE,knee,(12,8,6))
        if lod < 2:
            self.band((x,-.002,.277),(.098,.103,.015),COBALT if hero else RED,knee,(12,8,6))
            if hero:
                self.bar((x+.097*sign,0,.75),(.07,.184,.146),HEM,leg)
                self.bar((x+.112*sign,0,.792),(.07,.196,.043),COBALT,leg)
        # П'ятка і носок на одній площині. Підошва завжди прив'язана до стопи.
        self.rings([(x,.061,0,.104,.178),(x,.062,.025,.117,.192),(x,.062,.064,.115,.189)],
                   SOLE if hero else WHITE,foot,(16,10,8),.68)
        self.rings([(x,.063,.042,.112,.187),(x,.067,.097,.113,.187),
                    (x,.071,.133,.105,.162),(x,.01,.17,.101,.112),(x,0,.213,.093,.105)],
                   HEM if hero else RED,foot,(16,10,7),.72,(range(5),[0,1,2,4],[0,2,4]))
        self.band((x,.062,.054),(.12,.196,.02), WHITE,foot,(16,10,8),.68)
        if lod < 2:
            self.oval((x,.216,.103),(.097,.066,.044),COBALT if hero else CHERRY,foot,(10,7,0),(4,3,0))
            for i in range(3 if lod == 0 else 1):
                self.bar((x,.109+.028*i,.176-.009*i),(.113,.021,.017),WHITE,foot)
            self.bar((x+.106*sign,0,.109),(.026,.111,.042),ORANGE if hero else WHITE,foot)

    def finish(self, actor, paint):
        self.face()
        self.hair_and_hat()
        self.clothing()
        for side, sign in [('L',-1),('R',1)]:
            self.arm(side,sign)
            self.leg(side,sign)
        mesh = bpy.data.meshes.new(f'{actor.name}_LOD{self.lod}')
        mesh.from_pydata(self.v, [], self.f)
        mesh.validate(verbose=True)
        mesh.update()
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bmesh.ops.triangulate(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.polygons.foreach_set('use_smooth', [True]*len(mesh.polygons))
        attr = mesh.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='POINT')
        for sample, rgb in zip(attr.data,self.c):
            sample.color = (*rgb,1)
        mesh.materials.append(paint)
        model = bpy.data.objects.new(mesh.name, mesh)
        bpy.context.scene.collection.objects.link(model)
        model.parent = actor
        for bone in actor.data.bones:
            group = model.vertex_groups.new(name=bone.name)
            for i, weights in enumerate(self.w):
                if weights.get(bone.name,0):
                    group.add([i],weights[bone.name]/255,'REPLACE')
        model.modifiers.new('Bends','ARMATURE').object = actor
        return model


class Tank(Sculpt):
    """Здоровань у робочому комбінезоні. Профіль корпусу та щелепа
    відрізняються від бігуна, а довжина сегментів для кроку зберігається."""

    def __init__(self, lod):
        super().__init__(False,lod)
        self.skin = '67d6ac'

    def face(self):
        self.rings([(0,.081,1.589,.116,.14,.6),(0,.064,1.621,.207,.198,.8),
                    (0,.056,1.687,.259,.237),(0,.045,1.765,.281,.25),
                    (0,.013,1.868,.298,.257),(0,0,1.956,.285,.255),
                    (0,-.013,2.053,.237,.213),(0,0,2.10,.131,.148)],
                   self.skin,'head',(24,16,10),.71,(range(8),[0,1,2,3,4,5,7],[0,2,4,5,7]))
        self.oval((0,.241,1.832),(.083,.064,.043),'4db894',sides=(10,8,6))
        self.oval((0,.289,1.75),(.157,.037,.071),'331a35',sides=(16,10,7),levels=(7,5,3))
        for sign in (-1,1):
            self.oval((.295*sign,0,1.854),(.067,.059,.088),self.skin,sides=(10,7,5),levels=(6,4,3))
            self.oval((.309*sign,.048,1.85),(.036,.024,.044),'318676',sides=(8,5,0),levels=(5,3,0))
            self.oval((.118*sign,.251,1.909),(.081,.048,.083),WHITE,sides=(14,10,7),levels=(8,6,4))
            self.oval((.109*sign,.292,1.913),(.036,.019,.049),INK,sides=(10,7,6),levels=(7,5,3))
            self.oval((.109*sign+.014,.311,1.936),(.012,.008,.015),'ffffff',sides=(7,5,0),levels=(5,3,0))
            self.patch([(sign*x,z) for x,z in [(.016,1.973),(.042,1.951),(.191,1.998),(.224,2.036),
                        (.186,2.047),(.041,2.004)]],.266,.061,'22213a','head')
            self.bar((sign*.068,.323,1.713),(.049,.029,.052),WHITE,'head',.006*sign)
            if self.lod == 0:
                for i in range(2):
                    self.oval((sign*(.169+.036*i),.26-.014*i,1.803-.021*i),
                              (.015,.009,.012),'37947b',sides=7,levels=4)

    def hair_and_hat(self):
        self.rings([(0,-.109,1.863,.234,.173),(0,-.061,1.972,.27,.211),
                    (0,-.026,2.015,.283,.258),(-.012,-.018,2.145,.279,.237),
                    (-.02,-.024,2.179,.245,.19)],
                   '241f37','head',(16,12,8),.49,(range(5),[0,2,3,4],[0,2,4]))
        for side in (-1,1):
            self.oval((side*.274,.044,1.975),(.029,.086,.084),'241f37',sides=(9,6,0),levels=(5,4,0))
        if self.lod == 0:
            for i in range(3):
                self.bar((.257,.076,2.042+i*.033),(.035,.139,.014),'478770','head')

    def clothing(self):
        self.rings([(0,0,.794,.293,.229),(0,0,.886,.368,.283),(0,0,1.034,.353,.27)],
                   PANTS,'torso',(16,10,7),.76)
        self.rings([(0,.029,.967,.345,.289),(0,.045,1.077,.442,.363),
                    (0,.047,1.209,.482,.398),(0,.029,1.367,.483,.383),
                    (0,.008,1.503,.481,.346),(0,0,1.583,.446,.317),
                    (0,0,1.635,.316,.25),(0,0,1.678,.197,.167)],
                   'ff891c','torso',(20,14,9),.84,(range(8),[0,1,2,4,5,7],[0,2,4,7]))
        self.band((0,.045,1.159),(.486,.401,.045),'ffd456',sides=(20,14,9))
        self.band((0,.021,.994),(.396,.328,.068),INK,sides=(18,12,8))
        self.bar((0,.353,.993),(.168,.065,.114),GOLD)
        self.bar((0,.391,.993),(.097,.024,.057),HEM)
        for side in (-1,1):
            self.rings([(side*.213,.271,1.006,.065,.071),
                        (side*.226,.368,1.171,.064,.061),(side*.24,.359,1.333,.064,.06),
                        (side*.266,.303,1.496,.069,.061),(side*.276,.204,1.591,.068,.096),
                        (side*.28,.018,1.637,.067,.139)], INK,'torso',(10,8,5),.54)
            self.bar((side*.247,.415,1.382),(.136,.05,.074),GOLD)
            self.bar((side*.249,.444,1.384),(.071,.018,.033),'ffe892')
            self.rings([(side*.164,-.239,1.022,.066,.059),(0,-.359,1.346,.084,.049),
                        (side*.244,-.294,1.496,.068,.067),(side*.277,-.14,1.621,.067,.15)], INK,'torso',(9,7,5),.55)
            if self.lod < 2:
                self.oval((side*.22,.43,1.155),(.036,.021,.036),GOLD,'torso',(9,6,0),(5,3,0))
        self.bar((0,-.376,1.337),(.145,.055,.121),GOLD)

    def arm(self, side, sign):
        x = sign*.497
        arm, elbow = 'arm'+side, 'elbow'+side
        self.rings([(x,0,.963,.136,.14),(x,0,1.042,.157,.157),
                    (x+.011*sign,0,1.128,.175,.176),(x,0,1.22,.147,.152),
                    (x,0,1.314,.158,.155),(x,0,1.415,.168,.17),(x,0,1.537,.148,.156)],
                   self.skin, (arm,elbow,1.22,.224), (14,10,7),.89,
                   (range(7),[0,2,3,4,6],[0,2,3,5,6]))
        self.rings([(x,0,1.322,.187,.178), (x,0,1.43,.212,.211),
                    (x-.012*sign,0,1.549,.222,.218),(x-.042*sign,0,1.617,.182,.183),
                    (x-.092*sign,0,1.673,.129,.117)],
                   'ff941f',arm,(14,9,6),.84,(range(5),[0,2,3,4],[0,2,4]))
        self.band((x,0,1.343),(.204,.197,.036),'ffdb54',arm,(14,9,6))
        self.band((x,0,1.039),(.184,.193,.094),INK,elbow,(12,8,6))
        self.band((x,0,1.041),(.189,.197,.029),GOLD,elbow,(12,8,6))
        self.oval((x,0,.863),(.185,.174,.159),self.skin,elbow,(12,8,6),(7,5,4))
        self.oval((x-.132*sign,.095,.883),(.079,.081,.109),self.skin,elbow,(10,6,5),(6,4,3),lean=.039*sign)
        if self.lod < 2:
            for i in range(4):
                self.oval((x+.036*sign,.111-i*.074,.75+.016*abs(i-1)),
                          (.125,.046,.078),self.skin,elbow,(9,5,4),(5,3,3),lean=.018*sign)

    def leg(self, side, sign):
        x = .199*sign
        leg, knee, foot = 'leg'+side, 'knee'+side, 'foot'+side
        self.rings([(x,0,.153,.127,.129),(x,-.014,.269,.145,.149),
                    (x,-.023,.387,.154,.166),(x,0,.464,.147,.154),
                    (x,.018,.53,.161,.178),(x,.019,.603,.166,.178),
                    (x,0,.737,.182,.202),(x-.012*sign,0,.94,.18,.214)],
                   '354a75',(leg,knee,.53,.24),(14,9,6),.87,
                   (range(8),[0,2,3,4,5,7],[0,2,4,6,7]))
        self.band((x,0,.289),(.154,.161,.049),HEM,knee,(12,8,6))
        self.bar((x,.177,.539),(.199,.083,.162),HEM,knee)
        if self.lod < 2:
            self.bar((x,.218,.545),(.144,.024,.065),PANTS,knee,slope=.014*sign)
        self.rings([(x,.061,0,.162,.213),(x,.063,.029,.183,.249),(x,.063,.079,.186,.251)],
                   '26243c',foot,(16,10,8),.61)
        self.rings([(x,.062,.066,.181,.243),(x,.062,.153,.183,.241),
                    (x,.043,.194,.17,.222),(x,.009,.235,.153,.164),
                    (x,0,.277,.149,.153)],
                   INK,foot,(16,10,7),.68,(range(5),[0,1,2,4],[0,2,4]))
        if self.lod < 2:
            self.oval((x,.247,.131),(.159,.086,.077),'44537a',foot,(12,7,0),(5,3,0))
            self.bar((x,.164,.225),(.155,.047,.034),GOLD,foot)


def export(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    hero = name == 'hero'
    actor = bpy.data.objects.new(name, bpy.data.armatures.new(name+'Rig'))
    scene.collection.objects.link(actor)
    bpy.context.view_layer.objects.active = actor
    actor.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for key, (parent, loc) in pivots(hero, name == 'tank').items():
        bone = actor.data.edit_bones.new(key)
        bone.head = loc
        bone.tail = Vector(loc)+Vector((0,0,.13))
        if parent:
            bone.parent = actor.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    paint = bpy.data.materials.new(name+'Paint')
    if not paint.node_tree:
        paint.use_nodes = True
    nodes = paint.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .78
    color = nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Paint'
    paint.node_tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    for lod in range(3):
        sculpt = Tank(lod) if name == 'tank' else Sculpt(hero,lod)
        model = sculpt.finish(actor,paint)
        bpy.ops.object.select_all(action='DESELECT')
        actor.select_set(True)
        model.select_set(True)
        output = OUT / f'{name}-{lod}.glb'
        bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', use_selection=True,
            export_animations=False, export_texcoords=False, export_vertex_color='ACTIVE',
            export_all_vertex_colors=False, export_yup=True, export_skins=True)
        model.hide_render = lod > 0
        model.hide_set(lod > 0)
        print(f'{name} LOD{lod}: {len(model.data.polygons)} triangles, {len(model.data.vertices)} vertices, {output.stat().st_size} bytes')
    bpy.ops.object.select_all(action='DESELECT')
    actor.select_set(True)
    bpy.context.view_layer.objects.active = actor
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.shading.type='SOLID'
            space.shading.color_type='VERTEX'
            space.overlay.show_overlays=False
            space.region_3d.view_distance = 4.1
            space.region_3d.view_location = (0,0,1.143)
            space.region_3d.view_rotation = Vector((1.2,-4,-.54)).to_track_quat('-Z','Y')
            space.region_3d.view_perspective='PERSP'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(LAB / f'{name}.blend'), compress=True)


if __name__ == '__main__':
    for character in ['hero', 'runner', 'tank']:
        export(character)
