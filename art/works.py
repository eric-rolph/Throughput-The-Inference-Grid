"""Generate the front-facing factory set with Blender 5.3 in a fresh process.

blender --background --factory-startup --python-exit-code 1 --python art/works.py
blender --background --factory-startup --python art/works.py -- --blend ../Works.blend

Run from the repository root. Pass one or more model names after -- for a
partial rebuild. A unit square projects to 256 x 221.7025 centered on (192,192).
The camera looks along +Y with a 60 degree elevation. Z projects upward by
128 pixels per unit. The shared Blender primitives and shading rig live in hardware.py.
"""

import argparse
from math import sin, cos, pi, sqrt, tau
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hardware import (  # noqa: E402
    scene,
    cam,
    aim,
    box,
    mesh,
    plate,
    drum,
    ring,
    hose,
    material,
    white,
    dark,
    black,
    ink,
    silver,
    steel,
    light,
    pilot,
    cyan_led,
    teal_led,
    violet_led,
    pink_led,
    fire,
    gold_led,
)

OUT = Path(__file__).resolve().parents[1] / "dist" / "works" / "props"
OUT.mkdir(exist_ok=True, parents=True)
cam.location = (0, -6, 6 * sqrt(3))
aim(cam, (0, 0, 0))
cam.data.shift_y = 0
cam.data.ortho_scale = 1.5
scene.cycles.samples = 54
scene.view_settings.look = "None"
scene.view_settings.view_transform = "Khronos PBR Neutral"
scene.view_settings.exposure = -0.76
for obj in scene.objects:
    if obj.type == "LIGHT" and obj.location.y < -3:
        obj.location = (-3.9, -2.3, 5)
        obj.data.energy = 690
        aim(obj, (0, 0, 0.2))

ice = material("Crystal skylight", "00f1f4", glow=1.7)
azurite = material("Crystal facet", "00a8c9", glow=0.85)
ocean = material("Crystal shade", "036389", metal=0.43)
aqua = material("Crystal highlight", "3bfff9", glow=2)
teal = material("Refrigerant", "02b5a2", metal=0.23)
blue = material("Cerulean", "007ce4", metal=0.24)
blue_led = material("Status", "009af3", glow=2)
iris = material("Iris", "7627d5")
violet = material("Orchid", "ac49ee")
gold = material("Solar", "ffd600")
copper = material("Winding", "e57926", 0.58)
orange = material("Safety", "ff6300")
rose = material("Rose", "e51b5c")
magenta = material("Spectrum", "ff5796")


def base(trim, led, cut=0.092):
    plate(0, 0, 0.04, 0.903, 0.898, 0.08, black, cut, 0.012)
    plate(0, 0, 0.084, 0.884, 0.883, 0.056, steel, cut, 0.01)
    plate(0, 0, 0.119, 0.849, 0.849, 0.056, dark, cut, 0.009)
    for s in (-1, 1):
        for t in (-1, 1):
            box(0.306 * s, 0.437 * t, 0.063, 0.133, 0.034, 0.071, trim, 0.009)
            box(0.312 * s, 0.456 * t, 0.063, 0.079, 0.012, 0.031, led, 0.004)
            box(0.437 * t, 0.306 * s, 0.063, 0.034, 0.133, 0.071, trim, 0.009)
            box(0.456 * t, 0.312 * s, 0.063, 0.012, 0.079, 0.031, led, 0.004)


def angles(n, offset=0):
    for i in range(n):
        a = tau * i / n + offset
        yield a, cos(a), sin(a)


def prism(x, y, r, h, tilt, spin):
    xyz = [
        (r * k * c, r * k * s, z * h)
        for k, z in ((0.71, 0), (1, 0.6), (0.54, 0.884))
        for _, c, s in angles(6, spin)
    ]
    xyz.append((0, 0, h))
    faces = [tuple(reversed(range(6)))]
    for j in (0, 6):
        for i in range(6):
            a, b = i + j, j + (i + 1) % 6
            faces.extend(((a, b, b + 6), (a, b + 6, a + 6)))
    faces.extend((i + 12, 12 + (i + 1) % 6, 18) for i in range(6))
    obj = mesh(xyz, faces, ocean, 0.004)
    for mat in (azurite, ice, aqua, light):
        obj.data.materials.append(mat)
    for p in obj.data.polygons:
        if p.index:
            group, index = divmod(p.index - 1, 12)
            p.material_index = (
                (0, 1, 1, 2, 1, 1, 1, 0, 2, 1, 0, 0),
                (2, 1, 2, 3, 3, 2, 1, 2, 1, 1, 1, 2),
                (3, 4, 4, 3, 2, 2),
            )[group][index]
    obj.location = (x, y, 0.191)
    obj.rotation_euler = (0.18, tilt, 0)


def source():
    base(steel, cyan_led, 0.148)
    drum(0, 0, 0.161, 0.437, 0.101, black, n=12)
    drum(0, 0, 0.218, 0.376, 0.049, steel, n=12)
    drum(0, 0, 0.25, 0.35, 0.045, ink, n=24)
    ring(0, 0, 0.266, 0.287, 0.022, ice)
    ring(0, 0, 0.268, 0.225, 0.013, azurite)
    for a, c, s in angles(4, pi / 4):
        box(0.408 * c, 0.408 * s, 0.208, 0.197, 0.196, 0.135, steel, 0.029, a)
        box(0.414 * c, 0.414 * s, 0.282, 0.151, 0.163, 0.072, dark, 0.017, a)
        for t in (-1, 1):
            box(
                0.428 * c - 0.038 * s * t,
                0.428 * s + 0.038 * c * t,
                0.32,
                0.089,
                0.026,
                0.017,
                ice,
                0.003,
                a,
            )
    for a, c, s in angles(4):
        box(0.373 * c, 0.373 * s, 0.229, 0.143, 0.248, 0.11, dark, 0.014, a)
        box(0.398 * c, 0.398 * s, 0.288, 0.044, 0.227, 0.057, silver, 0.009, a)
        box(0.337 * c, 0.337 * s, 0.288, 0.04, 0.15, 0.034, cyan_led, 0.008, a)
    prism(-0.09, -0.025, 0.089, 0.342, -0.55, 0.08)
    prism(0.115, -0.058, 0.091, 0.356, 0.534, 0.17)
    prism(0.012, 0.081, 0.174, 0.523, -0.085, 0.23)
    prism(-0.014, -0.121, 0.081, 0.207, 0.12, -0.15)


def cpu():
    base(blue, cyan_led)
    plate(0, 0, 0.235, 0.836, 0.809, 0.205, blue, 0.079, 0.021)
    plate(0, 0, 0.331, 0.801, 0.729, 0.136, white, 0.074, 0.023)
    # Horizontal ceramic retaining clips around two copper inductors.
    for s in (-1, 1):
        x = 0.334 * s
        box(x, 0, 0.311, 0.165, 0.427, 0.166, dark, 0.027)
        drum(x, 0, 0.362, 0.079, 0.376, ink, n=20).rotation_euler.x = pi / 2
        for i in range(7):
            ring(x, -0.145 + i * 0.048, 0.354, 0.069, 0.019, copper).rotation_euler.x = pi / 2
        for t in (-1, 1):
            y = 0.28 * t
            plate(x, y, 0.301, 0.183, 0.232, 0.247, white, 0.044, 0.016)
            box(x, y, 0.43, 0.119, 0.125, 0.023, blue)
            box(x, y, 0.445, 0.033, 0.089, 0.012, cyan_led)
        box(0, 0.338 * s, 0.404, 0.385, 0.059, 0.048, black)
        for v in (-1, 0, 1):
            box(0.107 * v, 0.34 * s, 0.434, 0.077, 0.033, 0.017, blue_led)
    # Raised silicon die with gold contacts on every side.
    plate(0, 0, 0.412, 0.511, 0.509, 0.069, dark, 0.05, 0.012)
    for a, c, s in angles(4):
        for i in range(5):
            t = (i - 2) * 0.064
            box(0.203 * c + t * s, 0.203 * s + t * c, 0.454, 0.083, 0.031, 0.032, gold, 0.004, a)
    plate(0, 0, 0.466, 0.386, 0.378, 0.073, black, 0.028, 0.011)
    plate(0, 0, 0.507, 0.303, 0.295, 0.041, cyan_led, 0.019)
    box(0, 0, 0.537, 0.226, 0.222, 0.036, blue, 0.016)
    box(0, 0, 0.563, 0.139, 0.136, 0.021, blue_led)
    box(0, -0.407, 0.229, 0.492, 0.037, 0.123, dark, 0.018)
    for i in range(5):
        box((i - 2) * 0.086, -0.426, 0.22, 0.063, 0.016, 0.053, cyan_led)


def gpu():
    base(iris, violet_led)
    plate(0, 0, 0.19, 0.881, 0.79, 0.123, iris, 0.075, 0.012)
    plate(0, 0, 0.242, 0.812, 0.75, 0.087, black, 0.06, 0.011)
    for s in (-1, 1):
        x = 0.212 * s
        plate(x, 0, 0.366, 0.389, 0.739, 0.23, iris, 0.068, 0.023)
        plate(x, 0, 0.476, 0.352, 0.698, 0.068, dark, 0.043, 0.015)
        for t in (-1, 1):
            y = 0.293 * t
            plate(x, y, 0.492, 0.312, 0.142, 0.122, violet, 0.034, 0.01)
            for j in range(4):
                box(x + (j - 1.5) * 0.066, y, 0.558, 0.031, 0.106, 0.019, black, 0.005)
            box(x + 0.137 * t, y * 0.51, 0.519, 0.03, 0.14, 0.041, violet_led)
        drum(x, 0, 0.53, 0.181, 0.079, black, n=8)
        drum(x, 0, 0.557, 0.16, 0.064, iris, n=8)
        drum(x, 0, 0.596, 0.131, 0.053, violet_led, n=6)
        drum(x, 0, 0.622, 0.093, 0.051, violet, n=6)
        drum(x, 0, 0.652, 0.045, 0.021, light, n=6)
        box(x, -0.372, 0.367, 0.237, 0.041, 0.154, black, 0.015)
        for i in (-1, 0, 1):
            box(x, -0.397, 0.366 + i * 0.045, 0.195, 0.012, 0.024, violet_led, 0.004)
        box(x + s * 0.191, 0, 0.364, 0.053, 0.499, 0.191, white, 0.014)
        box(x + s * 0.191, 0, 0.459, 0.034, 0.368, 0.038, violet_led, 0.007)
    box(0, 0, 0.331, 0.054, 0.601, 0.087, silver)
    for y in (-0.235, 0, 0.235):
        box(0, y, 0.429, 0.051, 0.113, 0.081, violet_led)


def hub():
    base(orange, gold_led, 0.125)
    plate(0, 0, 0.198, 0.894, 0.788, 0.165, white, 0.132, 0.016)
    plate(0, 0, 0.251, 0.838, 0.754, 0.086, orange, 0.118, 0.014)
    # Flared antenna housing and three stacked signal rings.
    drum(0, 0, 0.309, 0.326, 0.104, dark, n=12)
    drum(0, 0, 0.389, 0.314, 0.114, white, n=12, r2=0.265)
    drum(0, 0, 0.449, 0.273, 0.064, orange, n=12)
    drum(0, 0, 0.489, 0.21, 0.051, black, n=16)
    ring(0, 0, 0.523, 0.17, 0.021, gold_led)
    drum(0, 0, 0.543, 0.134, 0.085, white, n=12, r2=0.092)
    drum(0, 0, 0.63, 0.08, 0.17, gold, n=12, r2=0.023)
    drum(0, 0, 0.726, 0.029, 0.054, light)
    for a, c, s in angles(8):
        box(0.277 * c, 0.277 * s, 0.39, 0.075, 0.057, 0.127, orange, 0.009, a)
    for s in (-1, 1):
        # Outboard relay dishes on pivoting struts.
        x = 0.321 * s
        plate(x, 0.202, 0.32, 0.181, 0.187, 0.19, dark, 0.039, 0.013)
        drum(x, 0.203, 0.438, 0.086, 0.087, steel)
        pivot = bpy.data.objects.new("Dish pivot", None)
        bpy.context.collection.objects.link(pivot)
        pivot.location = (x, 0.204, 0.471)
        pivot.rotation_euler = (0.24, s * 0.52, 0)
        for obj in [
            drum(0, 0, 0.016, 0.049, 0.072, white, n=24, r2=0.145),
            drum(0, 0, 0.052, 0.127, 0.009, orange, b=0.002, n=24),
            ring(0, 0, 0.059, 0.13, 0.014, white),
            drum(0, 0, 0.104, 0.019, 0.105, dark),
            drum(0, 0, 0.162, 0.033, 0.036, gold_led),
        ]:
            obj.parent = pivot
        # Painted front shrouds and navigation lamps.
        x = 0.304 * s
        plate(x, -0.227, 0.317, 0.205, 0.217, 0.184, white, 0.044, 0.015)
        plate(x, -0.234, 0.416, 0.176, 0.088, 0.025, orange, 0.019)
        drum(x, -0.304, 0.409, 0.024, 0.021, pilot)
    box(0, -0.36, 0.264, 0.326, 0.056, 0.115, black, 0.017)
    for i in range(4):
        box(0.071 * (i - 1.5), -0.385, 0.27, 0.049, 0.022, 0.056, fire)


def power():
    base(gold, gold_led)
    plate(0, 0, 0.19, 0.823, 0.785, 0.14, gold, 0.081, 0.021)
    plate(0, 0, 0.248, 0.726, 0.726, 0.077, dark, 0.064, 0.014)
    # Axial turbine rotor and generator end bells.
    drum(0, 0, 0.338, 0.242, 0.802, black, n=32).rotation_euler.y = pi / 2
    for s in (-1, 1):
        for x, r, w, m in (
            (0.177, 0.259, 0.05, steel),
            (0.218, 0.242, 0.037, gold_led),
            (0.259, 0.265, 0.035, dark),
            (0.342, 0.289, 0.127, gold),
            (0.415, 0.206, 0.058, steel),
        ):
            drum(x * s, 0, 0.334, r, w, m, n=16).rotation_euler.y = pi / 2
        for t in (-1, 1):
            x, y = 0.31 * s, 0.311 * t
            plate(x, y, 0.299, 0.198, 0.154, 0.219, gold, 0.034, 0.014)
            drum(x, y, 0.419, 0.062, 0.042, black, n=8)
            drum(x, y, 0.446, 0.034, 0.021, silver, n=6)
            hose(
                [
                    (0.118 * s, 0.259 * t, 0.267),
                    (0.136 * s, 0.318 * t, 0.303),
                    (0.19 * s, 0.319 * t, 0.339),
                    (0.242 * s, 0.319 * t, 0.339),
                ],
                copper,
                0.023,
            )
        for i in range(3):
            box(0.336 * s, (i - 1) * 0.068, 0.616 - abs(i - 1) * 0.014, 0.084, 0.031, 0.027, dark, 0.007)
    for a, c, s in angles(12):
        obj = box(0, c * 0.259, 0.332 + s * 0.259, 0.329, 0.041, 0.068, steel)
        obj.rotation_euler.x = a
    plate(0, -0.063, 0.603, 0.339, 0.365, 0.074, gold, 0.073, 0.014)
    # Bolt inset, facing the operator. A solid silhouette at small sizes.
    outline = [
        (-0.017, 0.153),
        (0.109, 0.153),
        (0.034, 0.03),
        (0.114, 0.03),
        (-0.078, -0.16),
        (-0.036, -0.032),
        (-0.117, -0.032),
    ]
    mesh([(x, y - 0.063, 0.641) for x, y in outline], [list(reversed(range(7)))], ink, 0)
    box(0, -0.367, 0.243, 0.393, 0.066, 0.137, black, 0.015)
    for i in range(5):
        box(0.071 * (i - 2), -0.404, 0.244, 0.044, 0.009, 0.078, gold_led, 0.003)


def cool():
    base(teal, teal_led)
    plate(0, 0, 0.224, 0.868, 0.837, 0.198, teal, 0.09, 0.017)
    plate(0, 0, 0.316, 0.883, 0.851, 0.086, white, 0.079, 0.019)
    for t in (-1, 1):
        box(0, 0.414 * t, 0.225, 0.606, 0.043, 0.14, dark, 0.014)
        for i in range(3):
            box(
                0,
                0.438 * t,
                0.224 + (i - 1) * 0.041,
                0.554,
                0.019,
                0.021,
                teal_led if i == 1 else silver,
            )
        for s in (-1, 1):
            drum(s * 0.342, t * 0.321, 0.365, 0.05, 0.042, teal, n=8)
            drum(s * 0.342, t * 0.321, 0.392, 0.024, 0.02, silver, n=6)
    drum(0, 0, 0.354, 0.392, 0.061, teal)
    drum(0, 0, 0.387, 0.361, 0.042, ink)
    ring(0, 0, 0.409, 0.344, 0.014, teal_led)
    for a, c, s in angles(7):
        points = [
            (0.042, -0.033),
            (0.123, -0.062),
            (0.24, -0.045),
            (0.321, 0.045),
            (0.269, 0.159),
            (0.166, 0.076),
            (0.045, 0.026),
        ]
        vertices = [
            (c * x - s * y, s * x + c * y, z + y * 0.19) for z in (0.424, 0.453) for x, y in points
        ]
        faces = [tuple(reversed(range(7))), tuple(range(7, 14))]
        faces.extend((j, (j + 1) % 7, (j + 1) % 7 + 7, j + 7) for j in range(7))
        mesh(vertices, faces, teal, 0.009)
        hose([(c * x - s * y, s * x + c * y, 0.452 + y * 0.19) for x, y in points[1:4]], teal_led, 0.009)
    drum(0, 0, 0.448, 0.106, 0.081, dark)
    drum(0, 0, 0.498, 0.082, 0.039, silver)
    drum(0, 0, 0.524, 0.047, 0.02, teal_led, n=8)


def lab():
    base(rose, pink_led, 0.165)
    drum(0, 0, 0.212, 0.472, 0.167, rose, n=6)
    drum(0, 0, 0.29, 0.407, 0.139, white, n=6)
    drum(0, 0, 0.367, 0.362, 0.066, black, n=6)
    drum(0, 0, 0.396, 0.313, 0.061, magenta, n=6)
    drum(0, 0, 0.421, 0.277, 0.056, dark, n=6)
    for a, c, s in angles(6):
        box(0.328 * c, 0.328 * s, 0.377, 0.137, 0.077, 0.144, rose, 0.012, a)
        box(0.328 * c, 0.328 * s, 0.453, 0.09, 0.036, 0.014, pink_led, 0.005, a)
    # Three luminous orbital tracks around a floating sample.
    drum(0, 0, 0.464, 0.15, 0.091, ink, n=6)
    ring(0, 0, 0.515, 0.114, 0.012, rose)
    for i in range(3):
        a = i * pi / 3
        obj = ring(0, 0, 0.555, 0.222, 0.011, pink_led)
        obj.scale.y = 0.409
        obj.rotation_euler.z = a
        drum(0.222 * cos(a), 0.222 * sin(a), 0.557, 0.027, 0.036, light, n=16)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.072, location=(0, 0, 0.581))
    bpy.context.object.data.materials.append(magenta)
    for s in (-1, 1):
        for t in (-1, 1):
            x, y = s * 0.296, t * 0.269
            drum(x, y, 0.273, 0.097, 0.241, steel, n=12)
            drum(x, y, 0.381, 0.086, 0.081, white, n=12)
            drum(x, y, 0.429, 0.067, 0.04, rose, n=12)
            drum(x, y, 0.466, 0.044, 0.069, pink_led, n=12)
        box(0.118 * s, -0.392, 0.261, 0.183, 0.043, 0.108, black, 0.021)
        box(0.118 * s, -0.416, 0.271, 0.139, 0.021, 0.041, pink_led, 0.009)


def save_kit(path, collections):
    """Keep each sprite scene editable in addition to a linked lineup view."""
    layer = bpy.context.view_layer
    layer.active_layer_collection = layer.layer_collection
    for group in collections:
        scene.collection.children.unlink(group)
        group.hide_render = group.hide_viewport = False
    scene.name = "00  |  The Works"
    for i, group in enumerate(collections):
        single = scene.copy()
        single.use_fake_user = True
        single.name = f"{i + 1:02}  |  {group.name}"
        single.collection.children.link(group)
        single.render.filepath = f"//renders/{group.name}.png"

    columns = min(4, len(collections))
    rows = (len(collections) + columns - 1) // columns
    for i, group in enumerate(collections):
        ncols = min(columns, len(collections) - columns * (i // columns))
        x = (i % columns - (ncols - 1) / 2) * 1.13
        y = ((rows - 1) / 2 - i // columns) * 1.37
        inst = bpy.data.objects.new(group.name, None)
        scene.collection.objects.link(inst)
        inst.instance_type = "COLLECTION"
        inst.instance_collection = group
        inst.scale = (0.47,) * 3
        inst.location = (x * 0.47, y * 0.47, 0)
    gallery = cam.copy()
    gallery.data = cam.data.copy()
    gallery.name = "Lineup"
    scene.collection.objects.link(gallery)
    scene.collection.objects.unlink(cam)
    scene.camera = gallery
    gallery.data.ortho_scale = 0.47 * max(columns * 1.15, rows * 1.2)
    gallery.data.shift_y = 0.47 * 0.089 / gallery.data.ortho_scale
    scene.render.resolution_x = 384 * columns
    scene.render.resolution_y = round(
        scene.render.resolution_x * rows * 1.2 * 0.47 / gallery.data.ortho_scale
    )
    scene.render.filepath = "//renders/works.png"
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.region_3d.view_perspective = "CAMERA"
            view.region_3d.view_camera_zoom = 18
            view.overlay.show_overlays = False
            view.shading.color_type = "MATERIAL"
            view.shading.show_cavity = True
    bpy.ops.wm.save_as_mainfile(filepath=str(path.resolve()), compress=True)


def main():
    models = {fn.__name__: fn for fn in (source, cpu, gpu, hub, power, cool, lab)}
    parser = argparse.ArgumentParser()
    parser.add_argument("names", nargs="*")
    parser.add_argument("--blend", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    layer = bpy.context.view_layer
    collections = []
    for name in args.names or models:
        group = bpy.data.collections.new(name)
        scene.collection.children.link(group)
        collections.append(group)
        layer.active_layer_collection = layer.layer_collection.children[group.name]
        models[name]()
        scene.render.filepath = str(OUT / (name + ".png"))
        bpy.ops.render.render(write_still=True)
        group.hide_render = group.hide_viewport = True
    if args.blend:
        save_kit(args.blend, collections)


if __name__ == "__main__":
    main()
