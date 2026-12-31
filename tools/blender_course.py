"""blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender_course.py"""
import json
from pathlib import Path
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
profile = json.loads((root / 'server/mujoco/config/big_air_kicker.json').read_text())['profile']
pts = [(p['x'], p['z']) for p in profile['points']]
w = profile['width'] / 2
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def material(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    return mat


snow = material('Packed snow', (.88, .95, 1))
ice = material('Cut ice', (.36, .64, .88))
steel = material('Midnight steel', (.025, .063, .13))
blue = material('Course dye', (.025, .21, .86))
orange = material('Lip marker', (1, .18, .022))


def mesh(name, verts, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    assert not data.validate()
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    data.materials.append(mat)
    return obj


def strip(name, path, sides, mat):
    verts = [(x, y, z + dz) for x, z in path for y, dz in sides]
    return mesh(name, verts, [(i, i+2, i+3, i+1) for i in range(0, len(verts)-2, 2)], mat)


surface = strip('Ride surface', pts, [(-w, 0), (w, 0)], snow)
surface.data.materials.append(ice)
for poly, (x, _), (u, _) in zip(surface.data.polygons, pts, pts[1:]):
    if x == u:
        poly.material_index = 1

# Separate non-physical trim from the exact exported terrain.
for sign, side in [(-1, 'Near'), (1, 'Far')]:
    y = sign * w
    strip(side + ' fascia', pts, [(y, 0), (y, -.55)][::sign], ice)
    strip(side + ' beam', pts, [(y, -.55), (y, -.86)][::sign], steel)
    strip(side + ' dye', pts, [(y-sign*.40, .009), (y-sign*.18, .009)][::sign], blue)

for p in profile['points']:
    if p['label'] in ('takeoff_lip', 'knuckle', 'landing_mid', 'landing_end'):
        i = profile['points'].index(p)
        x, z = pts[i]
        u, h = pts[i-1]
        strip(p['label'], [(x-.22, z-.22*(z-h)/(x-u)), (x,z)],
              [(-w,.015), (w,.015)], orange if p['label']=='takeoff_lip' else blue)

frame = bpy.data.curves.new('Structure', 'CURVE')
frame.dimensions = '3D'
frame.bevel_depth = .105
frame.bevel_resolution = 1
frame.materials.append(steel)
scene.collection.objects.link(bpy.data.objects.new('Illustrative trestles', frame))


def beam(a, b):
    spline = frame.splines.new('POLY')
    spline.points.add(1)
    for p, co in zip(spline.points, [a, b]):
        p.co = (*co, 1)


floor = pts[-1][1] - 1
prev = None
for x in range(-48, 65, 8):
    a, b = next((a,b) for a,b in zip(pts,pts[1:]) if a[0] <= x < b[0])
    z = a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])-.65
    beam((x,-4.8,z), (x,4.8,z))
    for y in (-4.8,4.8):
        beam((x,y,floor), (x,y,z))
        if prev:
            u, h = prev
            beam((u,y,h), (x,y,floor))
            beam((u,y,floor), (x,y,z))
    prev = x,z

bpy.ops.object.camera_add(location=(55,-185,70))
cam = scene.camera = bpy.context.object
cam.rotation_euler = (Vector((25,0,6))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 166
cam.data.clip_end = 500
scene.render.resolution_x, scene.render.resolution_y = 1800, 840
scene.render.engine = 'BLENDER_WORKBENCH'
shade = scene.display.shading
shade.color_type = 'MATERIAL'
shade.show_cavity = True
shade.background_type = 'WORLD'
scene.world = bpy.data.worlds.new('Slate')
scene.world.color = (.065,.09,.14)
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.region_3d.view_perspective = 'CAMERA'
        area.spaces.active.overlay.show_overlays = False
        area.spaces.active.shading.color_type = 'MATERIAL'
path = str(root / 'models/SnowFlare.blend')
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
bpy.ops.wm.open_mainfile(filepath=path)
data = bpy.data.objects['Ride surface'].data
assert len(data.vertices) == len(pts)*2
for i, vertex in enumerate(data.vertices):
    x, z = pts[i//2]
    assert (vertex.co-Vector((x, w if i%2 else -w, z))).length < 1e-5
assert all(p.area > 0 for p in data.polygons)
print('Verified', len(data.vertices), 'vertices')
