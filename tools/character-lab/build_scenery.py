"""Предмети кампанії. З кореня проєкту
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/character-lab/build_scenery.py -- UKR POL
Без переліку країн перебудовуємо увесь набір.
"""
from pathlib import Path
import sys
import bpy
from mathutils import Vector

LAB=Path(__file__).resolve().parent
sys.path.insert(0,str(LAB/'scenes'))
sys.dont_write_bytecode=True
from geometry import Craft
from compact import compact
from mill import mill, sails
from railway import engine, coach
from bosphorus import ferry
from paris import eiffel
from convoy import truck, axle, plant
from guardian import sphinx
from terracotta import sentinel
from fiesta import cart, cartwheels
from fontana import fontana
from matsuri import fox, taiko
from atlantic import trawler
from skald import dragon

SCENES={
    'UKR':('mill',{'mill':mill,'sails':sails}),
    'POL':('railway',{'engine':engine,'coach':coach}),
    'TUR':('bosphorus',{'ferry':ferry}),
    'FRA':('paris',{'eiffel':eiffel}),
    'DEU':('convoy',{'truck':truck,'axle':axle,'plant':plant}),
    'EGY':('guardian',{'sphinx':sphinx}),
    'CHN':('terracotta',{'sentinel':sentinel}),
    'ESP':('fiesta',{'cart':cart,'cartwheels':cartwheels}),
    'ITA':('fontana',{'fontana':fontana}),
    'JPN':('matsuri',{'fox':fox,'taiko':taiko}),
    'PRT':('atlantic',{'trawler':trawler}),
    'SWE':('skald',{'dragon':dragon}),
}
OUT=LAB.parents[1]/'assets'/'scenery'


def export(code):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    name,parts=SCENES[code]
    mat=bpy.data.materials.new(name+'Finish')
    if not mat.node_tree:mat.use_nodes=True
    nodes=mat.node_tree.nodes
    paint=nodes.new('ShaderNodeVertexColor')
    paint.layer_name='Paint'
    shader=nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.618
    shader.inputs['Metallic'].default_value=.06
    mat.node_tree.links.new(paint.outputs['Color'],shader.inputs['Base Color'])
    models=[]
    for part,build in parts.items():
        for lod in range(2):
            c=Craft(lod)
            build(c)
            obj=c.mesh(f'{part}_{lod}',mat)
            obj.select_set(True)
            models.append((obj,lod))
            print(f'{code} {obj.name} {len(obj.data.polygons)} triangles, {len(obj.data.vertices)} vertices')
    path=OUT/(name+'.glb')
    path.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,
        export_animations=False,export_texcoords=False,export_vertex_color='ACTIVE',
        export_all_vertex_colors=False,export_yup=True,export_skins=False)
    compact(path)
    print(code,path.name,path.stat().st_size,'bytes')
    bpy.ops.object.select_all(action='DESELECT')
    for obj,lod in models:
        obj.hide_render=bool(lod)
        obj.hide_set(bool(lod))
        if code=='UKR' and obj.name.startswith('sails_'):obj.location=(0,2.947,7.18)
        if code=='POL' and obj.name.startswith('coach_'):obj.location=(-10.356,0,0)
        if code=='JPN' and obj.name.startswith('taiko_'):obj.location=(3.76,0,2.153)
        if code=='ESP' and obj.name.startswith('cartwheels_'):
            obj.location=(0,.98,.496)
            copy=obj.copy()
            bpy.context.scene.collection.objects.link(copy)
            copy.location=(0,-.98,.496)
            copy.hide_set(bool(lod))
        if code=='DEU' and obj.name.startswith('plant_'):obj.location=(0,10,0)
        if code=='DEU' and obj.name.startswith('axle_'):
            obj.location=(1.961,0,.505)
            for x in (-1.19,-2.262):
                copy=obj.copy()
                bpy.context.scene.collection.objects.link(copy)
                copy.location=(x,0,.505)
                copy.hide_set(bool(lod))
    bpy.context.view_layer.objects.active=models[0][0]
    bpy.context.view_layer.update()
    main=models[0][0]
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.type='SOLID'
            view.shading.color_type='VERTEX'
            view.overlay.show_overlays=False
            view.region_3d.view_distance=max(main.dimensions)*1.712
            view.region_3d.view_location=(0,0,main.dimensions.z*.493)
            view.region_3d.view_rotation=Vector((2.3,-4,-1)).to_track_quat('-Z','Y')
            view.region_3d.view_perspective='PERSP'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(LAB/'scenes'/(name+'.blend')),compress=True)


if __name__=='__main__':
    selected=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else SCENES
    for code in selected:export(code)
