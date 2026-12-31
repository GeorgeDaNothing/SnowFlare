"""Run with blender -b models/SnowFlare.blend --python-exit-code 1 -P tools/export_course.py"""
from pathlib import Path
import bpy

target = Path(__file__).resolve().parents[1] / 'models/SnowFlare.glb'
# Bake curve bevels (trestles) into triangles in memory only.
bpy.ops.object.select_all(action='DESELECT')
for obj in bpy.context.scene.objects:
    if obj.type == 'CURVE':
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
if bpy.context.selected_objects:
    bpy.ops.object.convert(target='MESH')
result = bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLB',
                                   export_yup=True, export_cameras=False,
                                   export_lights=False, export_animations=False)
if 'FINISHED' not in result:
    raise RuntimeError('Course export failed')
