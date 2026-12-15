"""Rebuild the orbital platform sprites in Blender 5.x.

    blender --background --factory-startup --python-exit-code 1 --python art/hardware.py
    blender --background --factory-startup --python art/hardware.py -- core relay

A floor square projects to a 256 x 128 diamond centered at pixel (192,288).
Run in a disposable Blender process. Use the optional --blend FILE argument to
save an editable kit with a lineup scene and individual sprite scenes.
"""

from math import cos, sin, pi, sqrt
from pathlib import Path
import argparse
import sys

import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / "dist" / "orbital" / "art"
OUT.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 40
scene.cycles.max_bounces = 5
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.025
scene.render.resolution_x = scene.render.resolution_y = 384
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = -0.3
# Use OptiX when available, otherwise leave the portable CPU setup in place.
prefs = bpy.context.preferences.addons["cycles"].preferences
if any(d.type == "OPTIX" for d in prefs.get_devices_for_type("OPTIX")):
    prefs.compute_device_type = "OPTIX"
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    scene.cycles.device = "GPU"

world = bpy.data.worlds.new("Orbit")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.2, 0.31, 0.56, 1)
scene.world = world


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


bpy.ops.object.camera_add(location=(8, -8, sqrt(128 / 3)))
cam = scene.camera = bpy.context.object
aim(cam, (0, 0, 0))
cam.data.type = "ORTHO"
cam.data.ortho_scale = 1.5 * sqrt(2)
cam.data.shift_y = 0.25


def softbox(pos, size, watts, color):
    bpy.ops.object.light_add(type="AREA", location=pos)
    light = bpy.context.object
    aim(light, (0, 0, 0.45))
    light.data.shape = "DISK"
    light.data.size = size
    light.data.energy = watts
    light.data.color = color


softbox((-2, -4, 5), 4, 620, (1, 0.86, 0.71))
softbox((1.6, 3, 3), 2.5, 520, (0.35, 0.64, 1))
softbox((4, -1, 1), 3, 80, (0.56, 0.69, 1))
softbox((-2, 1, 0.8), 2, 140, (0.26, 0.43, 1))


def material(name, rgb, metal=0.2, rough=0.32, glow=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    color = tuple((n / 255) ** 2.2 for n in bytes.fromhex(rgb)) + (1,)
    shader.inputs["Base Color"].default_value = mat.diffuse_color = color
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if glow:
        shader.inputs["Emission Color"].default_value = color
        shader.inputs["Emission Strength"].default_value = glow
    return mat


black = material("Graphite", "101622", 0.5)
dark = material("Anodized blue", "26354a", 0.6)
steel = material("Titanium", "657991", 0.65)
silver = material("Nickel", "afc1d6", 0.6)
white = material("Porcelain", "d7e1ed")
ink = material("Ceramic black", "060b16", 0.05, 0.6)
yellow = material("Amber", "ffa20a")
red = material("Vermilion", "f6420d")
aqua = material("Turquoise", "04cab5")
blue = material("Cryo", "148bf0")
purple = material("Ultraviolet", "7d24da")
green = material("Lime", "88da0c")
pink = material("Rose", "fa2264")
cyan_led = material("Data", "00ccff", glow=4)
violet_led = material("Tensor", "ba2dff", glow=4)
ice_led = material("Frost", "43daff", glow=3)
gold_led = material("Voltage", "ff9206", glow=4)
fire = material("Plasma", "ff4606", glow=5)
teal_led = material("Link", "02ffd3", glow=3)
lime_led = material("Charge", "81ff08", glow=3)
pink_led = material("Signal", "ff0861", glow=4)
pilot = material("Pilot", "ff0521", glow=4)
light = material("Phosphor", "e0f7ff", glow=3)


def part(obj, mat, bevel=0.008):
    obj.data.materials.append(mat)
    obj.name = mat.name
    if bevel:
        mod = obj.modifiers.new("Chamfer", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.harden_normals = True
        obj.modifiers.new("Machined faces", "WEIGHTED_NORMAL")
    return obj


def box(x, y, z, w, d, h, mat, b=0.008, rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    obj = bpy.context.object
    for v in obj.data.vertices:
        v.co.x *= w
        v.co.y *= d
        v.co.z *= h
    obj.rotation_euler.z = rot
    return part(obj, mat, b)


def drum(x, y, z, r, h, mat, b=0.007, n=48, r2=None):
    bpy.ops.mesh.primitive_cone_add(
        vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(x, y, z)
    )
    return part(bpy.context.object, mat, b)


def ring(x, y, z, r, thick, mat):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=r, minor_radius=thick, major_segments=64, minor_segments=10, location=(x, y, z)
    )
    return part(bpy.context.object, mat, 0)


def hose(coords, mat, r=0.015):
    curve = bpy.data.curves.new("Conduit", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth, curve.bevel_resolution = r, 3
    spline = curve.splines.new("POLY")
    spline.points.add(len(coords) - 1)
    for p, xyz in zip(spline.points, coords):
        p.co = (*xyz, 1)
    obj = bpy.data.objects.new("Cable", curve)
    bpy.context.collection.objects.link(obj)
    return part(obj, mat, 0)


def mesh(vertices, faces, mat, b=0.003):
    data = bpy.data.meshes.new(mat.name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new("Milled", data)
    bpy.context.collection.objects.link(obj)
    return part(obj, mat, b)


def plate(x, y, z, w, d, h, mat, cut=0.08, b=0.008):
    a, c = w / 2, d / 2
    xy = [
        (a - cut, c),
        (-a + cut, c),
        (-a, c - cut),
        (-a, -c + cut),
        (-a + cut, -c),
        (a - cut, -c),
        (a, -c + cut),
        (a, c - cut),
    ]
    xyz = [(x + u, y + v, z + t * h / 2) for t in (-1, 1) for u, v in xy]
    faces = [list(reversed(range(8))), list(range(8, 16))]
    faces.extend((i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8) for i in range(8))
    return mesh(xyz, faces, mat, b)


def mount(led):
    plate(0, 0, 0.045, 0.96, 0.96, 0.09, black, 0.07)
    plate(0, 0, 0.09, 0.92, 0.92, 0.056, steel, 0.08)
    plate(0, 0, 0.124, 0.85, 0.85, 0.036, dark, 0.08)
    for s in [-1, 1]:
        box(0.47, s * 0.235, 0.06, 0.025, 0.14, 0.027, led)
        box(s * 0.235, -0.47, 0.06, 0.14, 0.025, 0.027, led)
        for t in [-1, 1]:
            drum(0.382 * s, 0.382 * t, 0.13, 0.041, 0.03, black, n=8)
            drum(0.382 * s, 0.382 * t, 0.15, 0.025, 0.016, silver, n=6)


def aerial(x, y, start, top):
    drum(x, y, start + 0.03, 0.044, 0.08, steel)
    drum(x, y, (start + top) / 2, 0.014, top - start, dark, 0.003)
    drum(x, y, top - 0.045, 0.02, 0.035, white, 0.004)
    drum(x, y, top, 0.021, 0.036, pilot)


def cpu():
    mount(cyan_led)
    plate(0, 0, 0.495, 0.76, 0.76, 0.73, black)
    for x in (-0.329, 0.329):
        box(x, 0, 0.507, 0.081, 0.77, 0.762, white, 0.019)
        box(x, -0.391, 0.485, 0.056, 0.019, 0.55, dark)
        box(x, -0.406, 0.538, 0.019, 0.014, 0.35, cyan_led)
    for i in range(6):
        z = 0.22 + i * 0.104
        box(0, -0.38, z, 0.54, 0.07, 0.084, dark, 0.012)
        box(0, -0.419, z, 0.49, 0.017, 0.051, ink)
        box(-0.052, -0.43, z, 0.34, 0.015, 0.025, cyan_led)
        box(0.194, -0.43, z, 0.034, 0.013, 0.028, gold_led if i == 4 else light)
    box(0.378, 0, 0.5, 0.044, 0.57, 0.65, dark, 0.018)
    for y in (-0.185, -0.095, -0.005, 0.085, 0.175):
        box(0.404, y, 0.515, 0.02, 0.052, 0.55, ink)
        box(0.416, y, 0.515, 0.01, 0.015, 0.48, steel)
    box(0.406, 0, 0.245, 0.014, 0.403, 0.036, cyan_led)
    plate(0, 0, 0.88, 0.756, 0.77, 0.083, white, 0.055, 0.015)
    box(0, 0, 0.922, 0.54, 0.51, 0.019, black)
    for i in range(8):
        box(0, -0.204 + i * 0.058, 0.94, 0.495, 0.033, 0.024, steel, 0.006)
    box(0, -0.329, 0.921, 0.36, 0.037, 0.018, blue)
    box(0, -0.393, 0.867, 0.4, 0.024, 0.034, cyan_led)


def gpu():
    mount(violet_led)
    plate(0, 0, 0.185, 0.86, 0.81, 0.095, purple)
    for x in (-0.215, 0.215):
        plate(x, 0.014, 0.604, 0.37, 0.704, 0.805, black, 0.044, 0.014)
        plate(x, 0.014, 0.938, 0.378, 0.712, 0.09, purple, 0.044, 0.012)
        plate(x, 0.014, 1, 0.357, 0.687, 0.044, silver, 0.048)
        box(x, -0.341, 0.587, 0.302, 0.058, 0.67, dark, 0.015)
        for t in (-1, 1):
            box(x + t * 0.119, -0.374, 0.587, 0.046, 0.03, 0.65, purple)
            box(x + t * 0.116, -0.392, 0.603, 0.026, 0.014, 0.539, violet_led)
            box(x + t * 0.03, -0.38, 0.724, 0.043, 0.041, 0.266, violet_led)
            box(x + t * 0.18, -0.266, 0.61, 0.032, 0.054, 0.642, steel)
        for i in range(5):
            box(x, -0.391, 0.318 + i * 0.051, 0.151, 0.031, 0.021, silver if i == 0 else purple, 0.004)
        for y in (-0.137, 0.162):
            drum(x, y, 1.029, 0.133, 0.02, ink)
            ring(x, y, 1.044, 0.105, 0.014, violet_led)
            drum(x, y, 1.04, 0.071, 0.014, dark, n=8)
            drum(x, y, 1.047, 0.039, 0.02, steel, n=8)
        box(x, -0.344, 0.948, 0.245, 0.034, 0.041, violet_led)
    for y in (-0.11, 0.172):
        box(0.404, y, 0.577, 0.065, 0.258, 0.583, steel, 0.018)
        box(0.439, y, 0.577, 0.022, 0.204, 0.529, black)
        for i in range(9):
            box(
                0.454,
                y,
                0.361 + i * 0.055,
                0.016,
                0.186,
                0.027,
                violet_led if i in (2, 7) else purple,
                0.004,
            )


def pdu():
    mount(gold_led)
    plate(0, 0, 0.417, 0.823, 0.77, 0.57, dark)
    plate(0, 0, 0.226, 0.856, 0.806, 0.119, yellow)
    plate(0, 0, 0.636, 0.856, 0.806, 0.122, yellow)
    for x in (-0.306, 0.306):
        box(x, -0.345, 0.436, 0.12, 0.101, 0.482, yellow, 0.017)
        box(x, -0.405, 0.467, 0.048, 0.019, 0.196, black)
        box(x, -0.418, 0.462, 0.034, 0.015, 0.139, gold_led)
    box(0, -0.394, 0.43, 0.427, 0.047, 0.459, black, 0.021)
    box(0, -0.421, 0.43, 0.394, 0.024, 0.421, yellow, 0.016)
    # Raised lightning emblem, clocked toward the camera-facing panel.
    outline = [
        (-0.011, 0.169),
        (0.119, 0.169),
        (0.025, 0.036),
        (0.119, 0.036),
        (-0.083, -0.17),
        (-0.032, -0.032),
        (-0.124, -0.032),
    ]
    mesh([(x, -0.436, 0.43 + z) for x, z in outline], [list(reversed(range(7)))], ink, 0)
    for i in range(7):
        y = -0.248 + i * 0.084
        box(0.438, y, 0.431, 0.06, 0.043, 0.289, steel)
        box(0.463, y, 0.431, 0.015, 0.025, 0.26, silver)
    box(0.43, 0, 0.65, 0.02, 0.31, 0.028, black)
    plate(0, 0, 0.714, 0.774, 0.747, 0.065, steel)
    for x in (-0.247, 0, 0.247):
        drum(x, 0.053, 0.793, 0.095, 0.14, black, n=8)
        for i in range(3):
            drum(x, 0.053, 0.78 + i * 0.052, 0.093, 0.026, silver)
        drum(x, 0.053, 0.928, 0.049, 0.094, yellow)
        drum(x, 0.053, 0.984, 0.043, 0.023, gold_led)
        drum(x, -0.222, 0.766, 0.045, 0.052, black)
        hose([(x, -0.222, 0.774), (x, -0.222, 0.847), (x, -0.178, 0.895), (x, 0.012, 0.895)], ink, 0.021)
    for t in (-1, 1):
        box(0.432, t * 0.218, 0.209, 0.026, 0.126, 0.05, black)


def cool():
    mount(ice_led)
    plate(0, 0, 0.313, 0.825, 0.82, 0.366, blue)
    plate(0, 0, 0.176, 0.88, 0.87, 0.05, white)
    for i in range(5):
        z = 0.222 + i * 0.055
        box(0.421, 0, z, 0.02, 0.641, 0.047, dark)
        box(0.438, 0, z, 0.027, 0.627, 0.021, ice_led if i == 3 else silver)
        box(0, -0.419, z, 0.66, 0.027, 0.049, black)
        box(0, -0.442, z, 0.635, 0.032, 0.021, ice_led if i == 3 else steel)
    plate(0, 0, 0.487, 0.901, 0.9, 0.075, white, 0.094)
    for s in (-1, 1):
        for t in (-1, 1):
            drum(s * 0.326, t * 0.324, 0.54, 0.045, 0.033, blue, n=8)
            drum(s * 0.326, t * 0.324, 0.563, 0.015, 0.023, silver, n=6)
        box(0.418, s * 0.322, 0.328, 0.054, 0.099, 0.28, white, 0.014)
        box(s * 0.322, -0.418, 0.328, 0.099, 0.054, 0.28, white, 0.014)
    drum(0, 0, 0.526, 0.403, 0.04, blue)
    drum(0, 0, 0.552, 0.384, 0.03, ink)
    ring(0, 0, 0.575, 0.348, 0.021, ice_led)
    for i in range(8):
        a = i * pi / 4
        xy = [
            (0.062, -0.029),
            (0.161, -0.044),
            (0.267, -0.01),
            (0.321, 0.057),
            (0.278, 0.145),
            (0.166, 0.074),
            (0.06, 0.02),
        ]
        blades = [
            (x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z) for z in (0.575, 0.597) for x, y in xy
        ]
        faces = [list(range(7, 14)), list(reversed(range(7)))]
        faces.extend((j, (j + 1) % 7, 7 + (j + 1) % 7, j + 7) for j in range(7))
        mesh(blades, faces, silver)
    drum(0, 0, 0.605, 0.104, 0.071, black)
    drum(0, 0, 0.645, 0.075, 0.027, blue)
    drum(0, 0, 0.667, 0.035, 0.027, ice_led)


def core():
    mount(fire)
    # The four armor pods leave two large windows into the hot coil.
    plate(0, 0, 0.235, 0.895, 0.89, 0.194, dark, 0.095)
    plate(0, 0, 0.307, 0.939, 0.93, 0.066, red, 0.095)
    for t in (-1, 1):
        for s in (-1, 1):
            x, y = 0.316 * t, 0.316 * s
            plate(x, y, 0.436, 0.273, 0.273, 0.32, white, 0.048, 0.014)
            plate(x, y, 0.59, 0.236, 0.236, 0.065, steel, 0.035)
            plate(x, y, 0.653, 0.182, 0.182, 0.09, black, 0.04)
            drum(x, y, 0.742, 0.056, 0.17, silver)
            drum(x, y, 0.757, 0.061, 0.061, red)
            drum(x, y, 0.844, 0.089, 0.109, dark, n=8)
            plate(x, y, 0.937, 0.207, 0.207, 0.159, white, 0.054)
            box(x, y + 0.14 * s, 0.437, 0.145, 0.017, 0.084, black)
            box(x, y + 0.15 * s, 0.437, 0.105, 0.014, 0.034, gold_led)
            box(x + 0.14 * t, y, 0.437, 0.017, 0.145, 0.084, black)
            box(x + 0.15 * t, y, 0.437, 0.014, 0.105, 0.034, gold_led)
    drum(0, 0, 0.375, 0.378, 0.093, black, n=12)
    drum(0, 0, 0.446, 0.37, 0.091, steel, n=12, r2=0.298)
    drum(0, 0, 0.689, 0.226, 0.457, fire)
    for z in (0.51, 0.615, 0.72, 0.825):
        ring(0, 0, z, 0.266, 0.032, red)
        ring(0, 0, z + 0.03, 0.278, 0.019, fire)
    for i in range(8):
        a = 2 * pi * i / 8 + pi / 8
        box(0.323 * cos(a), 0.323 * sin(a), 0.7, 0.051, 0.052, 0.5, dark, 0.012, a)
    drum(0, 0, 0.919, 0.321, 0.122, black, n=12, r2=0.395)
    drum(0, 0, 0.987, 0.408, 0.065, fire, n=12)
    drum(0, 0, 1.066, 0.452, 0.128, white, 0.015, n=12)
    drum(0, 0, 1.135, 0.361, 0.054, dark, n=12)
    drum(0, 0, 1.172, 0.257, 0.057, ink, n=12)
    for i in range(12):
        a = i * pi / 6 + pi / 12
        box(0.3 * cos(a), 0.3 * sin(a), 1.185, 0.113, 0.116, 0.076, steel if i % 3 else red, 0.013, a)
        box(0.438 * cos(a), 0.438 * sin(a), 1.065, 0.014, 0.098, 0.064, black, 0.005, a)
    ring(0, 0, 1.21, 0.191, 0.034, fire)
    ring(0, 0, 1.208, 0.136, 0.019, gold_led)
    drum(0, 0, 1.204, 0.095, 0.024, gold_led)
    aerial(0.05, 0.354, 1.11, 1.446)
    aerial(0.206, 0.269, 1.11, 1.33)
    for i in range(3):
        box((i - 1) * 0.078, -0.449, 0.208, 0.045, 0.016, 0.055, gold_led)
        box(0.449, (i - 1) * 0.078, 0.208, 0.016, 0.045, 0.055, gold_led)


def relay():
    mount(teal_led)
    plate(0, 0, 0.215, 0.833, 0.803, 0.15, white, 0.108)
    plate(0, 0, 0.291, 0.75, 0.742, 0.075, aqua, 0.075)
    drum(0, 0, 0.354, 0.34, 0.079, black, n=16)
    drum(0, 0, 0.402, 0.3, 0.06, teal_led, n=16)
    drum(0, 0, 0.487, 0.302, 0.129, dark, n=16, r2=0.191)
    box(0, 0, 0.569, 0.233, 0.23, 0.289, white, 0.038)
    for t in (-1, 1):
        for i in range(3):
            box(0.42, t * (0.115 + i * 0.055), 0.213, 0.023, 0.031, 0.099, black)
            box(t * (0.115 + i * 0.055), -0.407, 0.213, 0.031, 0.027, 0.099, black)
    # Parabolic dish with raised ribs and a three-leg feed support.
    pivot = bpy.data.objects.new("Azimuth", None)
    bpy.context.collection.objects.link(pivot)
    pivot.location = (0, 0, 0.664)
    pivot.rotation_euler = Vector((-0.34, -0.59, 0.75)).to_track_quat("Z", "Y").to_euler()

    def local(obj):
        obj.parent = pivot
        return obj

    steps, sections = 12, 64

    def xyz(r, a, offset=0):
        return r * cos(a), r * sin(a), 0.784 * r * r + offset

    shell = [
        xyz(0.435 * j / steps, 2 * pi * i / sections)
        for j in range(1, steps + 1)
        for i in range(sections)
    ]
    faces = []
    for j in range(steps - 1):
        for i in range(sections):
            u, v = j * sections + i, j * sections + (i + 1) % sections
            faces.append((u, u + sections, v + sections, v))
    obj = local(mesh(shell, faces, aqua, 0))
    obj.modifiers.new("Thickness", "SOLIDIFY").thickness = 0.026
    for poly in obj.data.polygons:
        poly.use_smooth = True
    for i in range(12):
        a = i * pi / 6
        local(hose([xyz(0.434 * j / steps, a, 0.008) for j in range(2, steps + 1)], dark, 0.008))
        if i % 4 == 1:
            local(hose([xyz(0.356, a), (0.013 * cos(a), 0.013 * sin(a), 0.446)], silver, 0.013))
    local(ring(0, 0, 0.15, 0.431, 0.027, white))
    local(ring(0, 0, 0.139, 0.402, 0.012, teal_led))
    local(ring(0, 0, 0.049, 0.23, 0.012, teal_led))
    local(drum(0, 0, 0.012, 0.109, 0.054, black))
    local(drum(0, 0, 0.225, 0.026, 0.433, dark))
    local(drum(0, 0, 0.451, 0.066, 0.127, black))
    local(drum(0, 0, 0.484, 0.071, 0.039, teal_led))
    local(drum(0, 0, 0.548, 0.046, 0.072, white))
    aerial(0.292, 0.29, 0.289, 0.645)


def battery():
    mount(lime_led)
    plate(0, 0, 0.207, 0.886, 0.85, 0.129, dark)
    for x, y, r in ((-0.186, -0.176, 0.263), (0.194, 0.181, 0.252)):
        drum(x, y, 0.521, r - 0.037, 0.621, green)
        drum(x, y, 0.312, r, 0.094, steel, n=12)
        drum(x, y, 0.793, r, 0.087, dark, n=12)
        drum(x, y, 0.864, r, 0.063, white, n=12)
        drum(x, y, 0.911, r - 0.066, 0.037, black, n=12)
        drum(x, y, 0.945, 0.102, 0.067, green, n=12)
        drum(x, y, 0.989, 0.081, 0.033, lime_led)
        for i in range(4):
            a = pi * 0.5 * i
            box(x + r * cos(a) * 0.89, y + r * sin(a) * 0.89, 0.554, 0.032, 0.12, 0.37, black, 0.007, a)
            for j in range(4):
                box(
                    x + r * cos(a) * 0.969,
                    y + r * sin(a) * 0.969,
                    0.438 + j * 0.08,
                    0.017,
                    0.08,
                    0.048,
                    lime_led,
                    0.004,
                    a,
                )
    for t in (-1, 1):
        x, y = t * 0.317, -t * 0.317
        box(x, y, 0.411, 0.21, 0.218, 0.435, steel, 0.019)
        box(x + 0.106, y, 0.419, 0.019, 0.158, 0.258, black)
        box(x, y - 0.115, 0.419, 0.158, 0.015, 0.258, black)
        box(x + 0.118, y, 0.419, 0.014, 0.052, 0.193, lime_led)
        box(x, y - 0.126, 0.419, 0.052, 0.012, 0.193, lime_led)
        box(x, y, 0.626, 0.196, 0.2, 0.059, green, 0.017)
        drum(x, y, 0.669, 0.065, 0.042, black, n=8)


def lab():
    mount(pink_led)
    plate(0, 0, 0.205, 0.873, 0.856, 0.123, white, 0.125)
    plate(0, 0, 0.274, 0.828, 0.811, 0.067, pink, 0.093)
    drum(0, 0, 0.347, 0.344, 0.096, black, n=12)
    drum(0, 0, 0.412, 0.286, 0.055, steel, n=12)
    drum(0, 0, 0.463, 0.226, 0.075, ink, n=12)
    ring(0, 0, 0.5, 0.181, 0.024, pink_led)
    drum(0, 0, 0.543, 0.104, 0.098, pink, n=8)
    drum(0, 0, 0.795, 0.021, 0.457, pink_led)
    for t in (-1, 1):
        x, y = t * 0.278, t * 0.278
        plate(x, y, 0.446, 0.207, 0.203, 0.335, dark, 0.037)
        plate(x, y, 0.68, 0.165, 0.16, 0.371, white, 0.031)
        plate(x, y, 0.836, 0.182, 0.182, 0.132, pink, 0.035)
        plate(x, y, 0.925, 0.133, 0.132, 0.067, pink_led, 0.025)
        drum(x, y, 0.995, 0.047, 0.147, dark)
        aerial(x, y, 1.034, 1.152)
        box(x + 0.086, y, 0.665, 0.015, 0.106, 0.167, black)
        box(x, y - 0.086, 0.665, 0.106, 0.015, 0.167, black)
        for i in range(3):
            z = 0.611 + i * 0.056
            box(x + 0.093, y, z, 0.012, 0.066, 0.025, pink_led)
            box(x, y - 0.093, z, 0.066, 0.012, 0.025, pink_led)
    for z, r in ((0.714, 0.16), (0.844, 0.218), (0.974, 0.284)):
        ring(0, 0, z, r, 0.023, pink_led)
    drum(0, 0, 0.981, 0.064, 0.145, white, n=8)
    drum(0, 0, 1.08, 0.043, 0.073, pink_led)
    for i in range(5):
        box((i - 2) * 0.075, -0.428, 0.21, 0.043, 0.017, 0.065, dark)
        box(0.438, (i - 2) * 0.075, 0.21, 0.017, 0.043, 0.065, dark)


def save_kit(path, collections):
    """Link each asset into its own ready-to-render scene and one overview."""
    layer = bpy.context.view_layer
    layer.active_layer_collection = layer.layer_collection
    for col in collections:
        scene.collection.children.unlink(col)
        col.hide_render = col.hide_viewport = False
    scene.name = "00  |  Hardware"
    for idx, col in enumerate(collections):
        # Camera and studio lighting are shared across the single-tile scenes.
        single = scene.copy()
        single.use_fake_user = True
        single.name = f"{idx + 1:02}  |  {col.name}"
        single.collection.children.link(col)
        single.render.filepath = f"//renders/{col.name}.png"

    # Scale the gallery instances down to keep the entire kit inside the rig.
    columns = min(4, len(collections))
    rows = (len(collections) + columns - 1) // columns
    for i, col in enumerate(collections):
        x = (i % columns - (columns - 1) / 2) * 1.55
        y = ((rows - 1) / 2 - i // columns) * 3.8
        inst = bpy.data.objects.new(col.name, None)
        scene.collection.objects.link(inst)
        inst.instance_type = "COLLECTION"
        inst.instance_collection = col
        inst.scale = (0.4,) * 3
        inst.location = Vector((x - y, x + y, 0)) * (0.4 / sqrt(2))
    overview = cam.copy()
    overview.data = cam.data.copy()
    overview.name = "Lineup"
    scene.collection.objects.link(overview)
    scene.collection.objects.unlink(cam)
    scene.camera = overview
    overview.data.ortho_scale = 0.4 * max(columns * 1.6, rows * 1.98)
    overview.data.shift_y = 0.4 * 0.49 / overview.data.ortho_scale
    scene.render.resolution_x = 384 * max(columns, 1)
    scene.render.resolution_y = round(
        scene.render.resolution_x * rows * 1.98 * 0.4 / overview.data.ortho_scale
    )
    scene.render.filepath = "//renders/overview.png"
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
    models = {m.__name__: m for m in (cpu, gpu, pdu, cool, core, relay, battery, lab)}
    parser = argparse.ArgumentParser()
    parser.add_argument("names", nargs="*", help="Model names to render")
    parser.add_argument("--blend", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    layer = bpy.context.view_layer
    collections = []
    for name in args.names or models:
        col = bpy.data.collections.new(name)
        collections.append(col)
        scene.collection.children.link(col)
        layer.active_layer_collection = layer.layer_collection.children[col.name]
        models[name]()
        scene.render.filepath = str(OUT / (name + ".png"))
        bpy.ops.render.render(write_still=True)
        col.hide_render = col.hide_viewport = True
    if args.blend:
        save_kit(args.blend, collections)


if __name__ == "__main__":
    main()
