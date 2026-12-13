"""Ігрові сітки з наявного zombie_hd.blend. Не перезаписує джерело.

blender -b --factory-startup --disable-autoexec assets/models/zombie_hd.blend \
  --python-exit-code 1 --python tools/character-lab/build_walker.py
"""
import sys
from pathlib import Path
from math import pi, sin, cos

import bpy
from mathutils import Matrix, Vector

LAB = Path(__file__).resolve().parent
GAME = '--game' in sys.argv
OUT = LAB.parents[1] / 'assets' / 'cast' if GAME else LAB
OUT.mkdir(exist_ok=True, parents=True)
SOURCE = Path(bpy.data.filepath)
if SOURCE.name != 'zombie_hd.blend':
    raise ValueError('Відкрий assets/models/zombie_hd.blend для побудови прототипу')

# Позитивна Y у Blender після glTF-експорту відповідає напряму −Z у грі.
# Система координат і назви потрібні для updateRig у src/characters.js.
PIVOTS = {
    'body': (0, 0, 0), 'legL': (-.15, 0, .62), 'legR': (.15, 0, .62),
    'armL': (-.32, .04, .99), 'armR': (.32, .04, 1.04),
    'torso': (0, 0, .62), 'head': (0, 0, 1.16),
}
PALETTE = {
    'ZSkin': '79c465', 'ZSkinDark': '378469', 'ZBlush': 'b4d464',
    'ZHair': '164651', 'ZShirt': '754cc6', 'ZShirtDark': '3a2869',
    'ZPants': '30446a', 'ZDark': '151b35', 'ZSole': '16203b',
    'ZShoes': '3e3460', 'ZGold': 'ffb52e', 'ZMouth': '4c153e',
    'ZMint': '56e2c7', 'ZSea': '205d60', 'ZWhite': 'fff5d8', 'ZEyeWhite': 'fffbec',
}


def bone_for(name):
    if name.startswith(('Sole', 'Shoe', 'ToeCap', 'Leg', 'Cuff', 'Ankle')):
        return 'legL' if '-' in name else 'legR'
    if name.startswith(('Sleeve', 'Forearm', 'Shoulder', 'Palm', 'Finger', 'Thumb')):
        return 'armL' if '-' in name else 'armR'
    if name.startswith(('Belt', 'Buckle', 'Shirt', 'Button', 'Collar', 'Neck')):
        return 'torso'
    return 'head'


def triangle_budget(name, lod):
    # Деталі обличчя зберігаємо довше за ґудзики, манжети й підошви.
    budgets = [
        (('HairCap', 'Quiff'), (64, 32, 16)),
        ('Head', (790, 470, 240)), ('Cheeks', (340, 176, 86)),
        (('EyeL', 'EyeR'), (244, 134, 60)), ('Pupil', (154, 86, 34)),
        ('Smile', (132, 72, 38)), ('EarIn', (54, 22, 0)),
        (('Shoulder', 'Shirt', 'Palm', 'Shoe'), (170, 86, 44)),
        (('Sleeve', 'Forearm', 'Leg', 'Belt', 'Ear', 'Nose'), (110, 64, 32)),
        (('Glint', 'Blush', 'Button', 'Patch', 'ToeCap'), (44, 24, 0)),
        ('Tuft', (48, 28, 12)), (('Finger', 'Thumb'), (58, 24, 12)),
    ]
    for prefix, budget in budgets:
        if name.startswith(prefix):
            return budget[lod]
    return (78, 40, 16)[lod]


def linear_color(material):
    rgb = bytes.fromhex(PALETTE[material])
    return tuple(((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 3294.6 for v in rgb)


def triangles(mesh):
    return sum(len(face.vertices) - 2 for face in mesh.polygons)


scene = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
objects = sorted([obj for obj in scene.objects if obj.type in {'MESH', 'CURVE'} and obj.name != 'Ground'],
                 key=lambda obj: obj.name)
# Запікаємо модифікатори саме .blend — модель у старому .glb відрізняється.
sources = []
for obj in objects:
    if obj.name.startswith(('Tuft', 'Button')):
        continue
    if GAME and obj.name.startswith(('Leg', 'Cuff', 'Ankle', 'Shoe', 'Sole', 'ToeCap', 'Shoulder', 'Sleeve', 'Forearm')):
        continue
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
    mesh.transform(obj.matrix_world)
    # У старій сітці білий носок майже збігався з поверхнею черевика.
    if obj.name.startswith('ToeCap'):
        for vertex in mesh.vertices:
            vertex.co.y += .035
            vertex.co.z += .012
    if obj.name.startswith('EarIn'):
        for vertex in mesh.vertices:
            vertex.co.y += .032
    bone = bone_for(obj.name)
    if bone.startswith('arm'):
        pivot = Vector(PIVOTS[bone])
        mesh.transform(Matrix.Translation(pivot) @ Matrix.Rotation(-pi / 2, 4, 'X') @ Matrix.Translation(-pivot))
    sources.append((obj.name, mesh, bone, linear_color(obj.active_material.name)))
for obj in list(scene.objects):
    bpy.data.objects.remove(obj, do_unlink=True)

# Шари зачіски та одяг повторюють кольори волоцюги у v790.
# Вони приєднуються до тих самих кісток і мають спільну палітру.
def trim(name, bone, material_name, points, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    mesh.calc_loop_triangles()
    sources.append((name, mesh, bone, linear_color(material_name)))


def lock(name, rings, shade):
    points, faces = [], []
    n = 8
    for j, (x, y, z, width, depth) in enumerate(rings):
        for i in range(n):
            angle = 2 * pi * i / n
            points.append((x + width * cos(angle), y + depth * sin(angle), z))
            if j:
                p = (j - 1) * n
                k = (i + 1) % n
                faces.append((p+i, p+k, p+n+k, p+n+i))
    faces.append(tuple(reversed(range(n))))
    faces.append(tuple(range(len(points) - n, len(points))))
    trim(name, 'head', shade, points, faces)


lock('HairCap', [(0, -.09, 1.65, .35, .29), (0, -.07, 1.78, .35, .33),
                 (-.05, -.07, 1.87, .31, .26), (-.12, -.11, 1.96, .14, .14)], 'ZHair')
for i in range(4):
    x = .235 - i * .129
    z = 1.71 + i * .028
    y = .2 - .034 * i
    lock('Quiff' + str(i), [(x, y, z, .077, .105), (x, y, z + .099, .153, .15),
                            (x - .046, y, z + .19, .127, .116),
                            (x - .214, y - .052, z + .305, .007, .01)],
         'ZHair' if i % 2 else 'ZSea')


def panel(name, xz, y, shade):
    n = len(xz)
    points = [(x, y + depth, z) for depth in (0, .018) for x, z in xz]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    for i in range(n):
        k = (i + 1) % n
        faces.append((i, i + n, k + n, k))
    trim(name, 'torso', shade, points, faces)


for side in (-1, 1):
    lapel = [(.0, 1.045), (.187, 1.092), (.27, 1.01), (.14, .884)]
    panel('Lapel' + str(side), [(side * x, z) for x, z in lapel], .247, 'ZMint')
panel('Tie', [(-.041, 1.028), (.04, 1.028), (.106, .762), (.053, .701), (-.018, .745)], .305, 'ZDark')
panel('Pin', [(-.061, 1.041), (.062, 1.041), (.041, .965), (-.025, .965)], .324, 'ZGold')
panel('Pocket', [(-.265, .862), (-.096, .862), (-.096, .736), (-.184, .705), (-.265, .736)], .267, 'ZShirtDark')
panel('Edging', [(-.272, .862), (-.088, .862), (-.088, .828), (-.272, .828)], .288, 'ZMint')


if GAME:
    import runpy
    Sculpt = runpy.run_path(str(LAB / 'build_cast.py'))['Sculpt']

    # У грі стегна вищі, а плечі та голова вужчі, ніж у прототипу.
    # Підошви та верхівка нерухомі. Очі над лінією 0,74 зросту.
    def fit(point):
        x, y, z = point
        if z <= .17:
            h = z
        elif z <= .62:
            h = .17 + (z - .17) * .68 / .45
        elif z <= 1.16:
            h = .85 + (z - .62) * .57 / .54
        else:
            h = 1.42 + (z - 1.16) * .68 / .939
        return (.838 * x, .82 * y, h)

    for name, mesh, bone, color in sources:
        for v in mesh.vertices:
            if bone.startswith('arm'):
                # Не видовжуємо пальців та передпліччя разом з ногами.
                pivot = Vector(PIVOTS[bone])
                v.co = Vector(fit(pivot)) + (v.co - pivot) * .91
            else:
                v.co = fit(v.co)
        mesh.update()
    PIVOTS = {name: fit(point) for name, point in PIVOTS.items()}
    for side in ['L','R']:
        x,y,z = PIVOTS['arm'+side]
        PIVOTS['elbow'+side] = (x,y,z-.286)
        x,y,z = PIVOTS['leg'+side]
        PIVOTS['knee'+side] = (x,y,(z+.14)/2)
        PIVOTS['foot'+side] = (x,y,.14)


def game_limbs(lod):
    # Спільний спосіб побудови перерізів і ваг із рештою героїв. Долоні та пальці
    # залишаються авторськими, а лікоть і коліно проходять крізь суцільну сітку.
    parts = Sculpt(False,lod)
    purple, mint, navy = PALETTE['ZShirt'], PALETTE['ZMint'], PALETTE['ZDark']
    for sign, side in [(-1,'L'), (1,'R')]:
        leg, knee, foot = 'leg'+side, 'knee'+side, 'foot'+side
        x, _, h = PIVOTS[leg]
        parts.rings([(x,0,.162,.083,.086),(x,-.013,.32,.101,.103),
                     (x,0,.438,.094,.1),(x,.009,.495,.101,.116),
                     (x,.011,.546,.111,.117),(x,0,.712,.117,.119),(x,0,h+.029,.125,.129)],
                    PALETTE['ZPants'], (leg,knee,.495,.19), (12,8,6),.89,
                    (range(7),[0,1,2,3,4,6],[0,1,3,5,6]))
        parts.band((x,0,.224),(.103,.109,.045),navy,knee,(12,8,6))
        if lod < 2:
            parts.band((x,0,.258),(.104,.11,.015),mint,knee,(12,8,6))
            parts.bar((x,.112,.482),(.127,.049,.097),PALETTE['ZShirtDark'],knee,.018*sign)

        # Носок і п'ятка мають спільну площину опори.
        parts.rings([(x,.058,0,.102,.164),(x,.061,.029,.116,.188),(x,.061,.068,.117,.191)],
                    PALETTE['ZSole'],foot,(14,9,7),.68)
        parts.rings([(x,.06,.054,.11,.184),(x,.069,.112,.112,.181),
                     (x,.056,.152,.108,.157),(x,.01,.198,.096,.107)],
                    PALETTE['ZShoes'],foot,(14,9,7),.69,(range(4),range(4),[0,1,3]))
        parts.band((x,.061,.059),(.121,.196,.019),PALETTE['ZWhite'],foot,(14,9,7),.68)
        if lod < 2:
            for i in range(2 if lod == 0 else 1):
                parts.bar((x,.144+i*.034,.175-i*.017),(.11,.031,.024),mint,foot)
            parts.bar((x+sign*.106,.051,.108),(.025,.121,.046),mint,foot,.023)

        arm, elbow = 'arm'+side, 'elbow'+side
        x,y,h = PIVOTS[arm]
        parts.rings([(x,0,h-.523,.064,.067),(x,.013,h-.413,.076,.08),
                     (x,y-.009,h-.342,.078,.079),(x,y,h-.286,.08,.08),
                     (x,y,h-.225,.073,.075),(x,y,h-.114,.082,.086)],
                    PALETTE['ZSkin'],(arm,elbow,h-.286,.167),(10,8,6),.96,
                    (range(6),[0,1,2,3,5],[0,1,3,5]))
        parts.rings([(x,y,h-.239,.103,.106),(x,y,h-.174,.113,.121),
                     (x+.019*sign,y,h-.045,.125,.14),(x+.009*sign,y,h+.068,.125,.121),
                     (x-.033*sign,y,h+.104,.099,.085)],
                    purple,arm,(12,8,6),.91,(range(5),[0,2,3,4],[0,2,4]))
        parts.band((x,y,h-.216),(.117,.12,.038),PALETTE['ZShirtDark'],arm,(12,8,6))
        parts.band((x,y,h-.236),(.119,.122,.016),mint,arm,(12,8,6))
        if lod < 2:
            parts.band((x,.006,h-.463),(.081,.082,.024),navy,elbow,(10,7,5))
    return parts

armature = bpy.data.armatures.new('WalkerRig')
actor = bpy.data.objects.new('Walker', armature)
scene.collection.objects.link(actor)
bpy.context.view_layer.objects.active = actor
actor.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for name, point in PIVOTS.items():
    bone = armature.edit_bones.new(name)
    bone.head = point
    bone.tail = Vector(point) + Vector((0, 0, .16))
    if name != 'body':
        parent = {'elbow': 'arm', 'knee': 'leg', 'foot': 'knee'}.get(name[:-1])
        bone.parent = armature.edit_bones[parent+name[-1] if parent else 'body']
bpy.ops.object.mode_set(mode='OBJECT')
actor.select_set(False)

material = bpy.data.materials.new('WalkerPaint')
if not material.node_tree:
    material.use_nodes = True
nodes = material.node_tree.nodes
bsdf = nodes.get('Principled BSDF')
bsdf.inputs['Roughness'].default_value = .73
paint = nodes.new('ShaderNodeVertexColor')
paint.layer_name = 'Paint'
material.node_tree.links.new(paint.outputs['Color'], bsdf.inputs['Base Color'])


def build_mesh(lod):
    positions, faces, colors = [], [], []
    weights = {bone: [] for bone in PIVOTS}
    for name, mesh, bone, rgb in sources:
        if GAME and name.startswith(('Palm','Finger','Thumb')):
            bone = 'elbow' + bone[-1]
        target = triangle_budget(name, lod)
        if not target:
            continue
        temp = bpy.data.objects.new('Piece', mesh)
        scene.collection.objects.link(temp)
        n = triangles(mesh)
        if n > target:
            mod = temp.modifiers.new('Reduce', 'DECIMATE')
            mod.ratio = target / n
            mod.use_collapse_triangulate = True
        evaluated = temp.evaluated_get(bpy.context.evaluated_depsgraph_get())
        part = evaluated.to_mesh()
        offset = len(positions)
        for vert in part.vertices:
            weights[bone].append(len(positions))
            positions.append(vert.co.copy())
            # Легка контактна тінь унизу кожної деталі запікається в колір вершини.
            lift = .86 + .14 * vert.normal.z
            colors.append(tuple(c * lift for c in rgb) + (1.0,))
        part.calc_loop_triangles()
        faces.extend(tuple(offset + i for i in tri.vertices) for tri in part.loop_triangles)
        evaluated.to_mesh_clear()
        bpy.data.objects.remove(temp, do_unlink=True)
    if GAME:
        limbs = game_limbs(lod)
        offset = len(positions)
        positions.extend(limbs.v)
        colors.extend((*rgb,1) for rgb in limbs.c)
        faces.extend(tuple(offset+i for i in face) for face in limbs.f)
    data = bpy.data.meshes.new(f'Walker_LOD{lod}')
    data.from_pydata(positions, [], faces)
    data.validate(verbose=True)
    data.update()
    data.polygons.foreach_set('use_smooth', [True] * len(data.polygons))
    attr = data.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='POINT')
    for item, rgba in zip(attr.data, colors):
        item.color = rgba
    data.materials.append(material)
    model = bpy.data.objects.new(data.name, data)
    scene.collection.objects.link(model)
    model.parent = actor
    for name, indices in weights.items():
        group = model.vertex_groups.new(name=name)
        if indices:
            group.add(indices, 1.0, 'REPLACE')
        if GAME:
            for i, influences in enumerate(limbs.w):
                if influences.get(name,0):
                    group.add([offset+i], influences[name]/255, 'REPLACE')
    model.modifiers.new('WalkerRig', 'ARMATURE').object = actor
    return model


for lod in range(3):
    model = build_mesh(lod)
    bpy.ops.object.select_all(action='DESELECT')
    actor.select_set(True)
    model.select_set(True)
    output = OUT / f'walker-{lod}.glb'
    bpy.ops.export_scene.gltf(
        filepath=str(output), export_format='GLB', use_selection=True,
        export_animations=False, export_texcoords=False, export_vertex_color='ACTIVE',
        export_all_vertex_colors=False, export_yup=True, export_skins=True,
    )
    model.hide_render = lod > 0
    model.hide_set(lod > 0)
    print(f'LOD{lod}: {triangles(model.data)} triangles, {len(model.data.vertices)} vertices, {output.stat().st_size} bytes')
for _, mesh, _, _ in sources:
    bpy.data.meshes.remove(mesh)
bpy.ops.object.select_all(action='DESELECT')
actor.select_set(True)
bpy.context.view_layer.objects.active = actor
# У Blender під час відкриття руки вже у звичній позі. GLB зберігає нейтральну для гри.
for name in ['armL', 'armR']:
    arm = actor.pose.bones[name]
    arm.rotation_mode = 'XYZ'
    arm.rotation_euler.x = 1.35
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        space = area.spaces.active
        space.shading.type = 'SOLID'
        space.shading.color_type = 'VERTEX'
        space.overlay.show_overlays = False
        space.region_3d.view_distance = 3.9
        space.region_3d.view_location = (0, 0, 1.04)
        space.region_3d.view_rotation = Vector((1.5, -4, -.7)).to_track_quat('-Z', 'Y')
        space.region_3d.view_perspective = 'PERSP'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(LAB / ('walker-game.blend' if GAME else 'walker.blend')), compress=True)
