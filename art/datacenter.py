"""Rebuild the datacenter equipment set with Blender 5.3.

Run from the repository root in a fresh headless process. This script reuses
hardware.py's primitive builders, which clear the active Blender scene.

blender --background --factory-startup --python-exit-code 1 --python art/datacenter.py
blender --background --factory-startup --python art/datacenter.py -- --blend ../Datacenter.blend
blender --background --factory-startup --python art/datacenter.py -- switch cpu
"""

import argparse
from math import cos, sin, pi, radians, tau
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
    drum,
    ring,
    plate,
    part,
    mesh,
    material,
    black,
    dark,
    silver,
    steel,
    white,
    ink,
    light,
    pilot,
    cyan_led,
    teal_led,
    gold_led,
    violet_led,
    lime_led,
)

OUT = Path(__file__).resolve().parents[1] / "dist" / "network" / "props"
OUT.mkdir(exist_ok=True, parents=True)

# The camera and plate depth keep every foot on a common baseline even as
# the equipment widths vary. All models share a consistent pixel scale.
YAW = radians(16)
PITCH = radians(23)
cam.location = (12 * sin(YAW) * cos(PITCH), -12 * cos(YAW) * cos(PITCH), 12 * sin(PITCH))
aim(cam, (0, 0, 0))
cam.data.ortho_scale = 1.655
cam.data.shift_y = 0.354
scene.render.resolution_x = scene.render.resolution_y = 320
scene.view_settings.look = "None"
scene.view_settings.view_transform = "Khronos PBR Neutral"
scene.view_settings.exposure = -0.8
scene.cycles.samples = 56
for obj in scene.objects:
    if obj.type != "LIGHT":
        continue
    if obj.location.y < -3:
        obj.location = (-3.8, -3.5, 5.2)
        obj.data.energy = 860
        aim(obj, (0, 0, 0.53))
    if obj.location.x > 3:
        obj.data.energy = 97
    if obj.location.y > 2:
        obj.data.energy = 490
        obj.data.color = (0.48, 0.72, 1)

cream = material("Warm porcelain", "f8f3df", 0.06)
ivory = material("Servers / Ivory", "f6f7fc", 0.12)
navy = material("Midnight", "212f4c", 0.3)
gunmetal = material("Graphite steel", "475668", 0.47)
aluminum = material("Brushed aluminum", "9eafc1", 0.57)
ocean = material("Gateway ceramic", "008cd7")
sky = material("WAN light", "00c9ff", glow=2.9)
blue = material("Cobalt trim", "114fd8", 0.31)
blue_led = material("Blue LED", "0066ff", glow=1.8)
fiber = material("Aqua jacket", "00ddd3", 0.07, 0.43)
teal = material("Teal alloy", "00bad0", 0.18, glow=0.12)
mint = material("Chiller trim", "16d2ba")
rubber = material("Insulation", "242838", 0.01, 0.52)
grape = material("Violet alloy", "6227b4", 0.32)
violet = material("Purple trim", "ad4af4", 0.20, glow=0.2)
purple_led = material("Violet LED", "9412ff", glow=2.2)
lime = material("Flash green", "83ce00")
green = material("Cache casing", "427d1c")
yellow = material("UPS safety", "ffca02", 0.10)
orange = material("Amber conduit", "ff8006")
red = material("Positive terminal", "ff3221")


def patch(points, mat, r=0.012):
    """A smooth, editable patch lead with a natural bend between anchor points."""
    curve = bpy.data.curves.new("Cable", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = r
    curve.bevel_resolution = 3
    curve.resolution_u = 8
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for p, co in zip(spline.bezier_points, points):
        p.co = co
        p.handle_left_type = p.handle_right_type = "AUTO"
    obj = bpy.data.objects.new("Jumper", curve)
    bpy.context.collection.objects.link(obj)
    return part(obj, mat, 0)


def front(x, y, z, r, h, mat, n=32, bevel=0.005):
    face = drum(x, y, z, r, h, mat, n=n, b=bevel)
    face.rotation_euler.x = pi / 2
    return face


def fan(x, y, z, r, trim, led):
    """Axial rotor, recessed motor and perimeter gasket on the front plane."""
    front(x, y, z, r, 0.037, black, 48)
    front(x, y - 0.019, z, 0.921 * r, 0.022, trim, 48)
    front(x, y - 0.032, z, 0.853 * r, 0.016, ink, 48)
    ring(x, y - 0.049, z, 0.856 * r, 0.032 * r, led).rotation_euler.x = pi / 2
    for i in range(8):
        a = i * tau / 8
        c, s = cos(a), sin(a)
        points = [
            (0.137, -0.124),
            (0.423, -0.16),
            (0.639, -0.084),
            (0.798, 0.106),
            (0.735, 0.257),
            (0.641, 0.366),
            (0.49, 0.215),
            (0.171, 0.049),
        ]
        verts = [
            (x + r * (u * c - v * s), y - 0.042 - r * (k + 0.12 * v), z + r * (u * s + v * c))
            for k in (0, 0.05)
            for u, v in points
        ]
        faces = [tuple(reversed(range(8))), tuple(range(8, 16))]
        faces.extend((j, (j + 1) % 8, (j + 1) % 8 + 8, j + 8) for j in range(8))
        mesh(verts, faces, aluminum, r * 0.02)
    front(x, y - 0.052, z, r * 0.274, 0.035, black)
    front(x, y - 0.074, z, r * 0.182, 0.021, trim)
    front(x, y - 0.085, z, r * 0.09, 0.01, led)


def pad(width, accent):
    d = (1.008 - width * sin(YAW)) / cos(YAW)
    for s in (-1, 1):
        for t in (-1, 1):
            box(s * (width / 2 - 0.102), t * (d / 2 - 0.093), 0.037, 0.15, 0.136, 0.074, rubber, 0.015)
    plate(0, 0, 0.093, width, d, 0.101, dark, 0.036, 0.015)
    plate(0, 0, 0.137, width - 0.022, d - 0.022, 0.034, accent, 0.026, 0.007)
    return d


def lid(w, d, z, mat, trim):
    plate(0, 0, z, w, d, 0.085, mat, 0.041, 0.015)
    # A recessed service hatch with a narrow line of stamped louvers.
    plate(0, 0.045, z + 0.041, w * 0.71, d * 0.58, 0.019, trim, 0.023, 0.006)
    plate(0, 0.045, z + 0.049, w * 0.65, d * 0.52, 0.019, mat, 0.023, 0.006)
    for i in range(6):
        box((i - 2.5) * 0.074, 0.045, z + 0.061, 0.029, d * 0.315, 0.009, dark, 0.004)
    for s in (-1, 1):
        for t in (-1, 1):
            drum(s * (w / 2 - 0.074), t * (d / 2 - 0.069), z + 0.045, 0.014, 0.012, steel, n=6)


def side_panel(x, d, z, h, mat, trim):
    box(x, 0.011, z, 0.032, d - 0.086, h, mat, 0.015)
    box(x + 0.021, 0.025, z, 0.012, d * 0.704, h * 0.678, trim, 0.006)
    for i in range(8):
        box(x + 0.032, 0.024, z + h * (i - 3.5) * 0.073, 0.011, d * 0.548, 0.025, black, 0.005)


def jumper(a, b, y, mat, drop=0.108, slack=0.089, r=0.014):
    """Connect front ports at coordinates (x,z) with a hanging patch lead."""
    for x, z in (a, b):
        box(x, y, z, 0.067, 0.049, 0.048, black, 0.004)
        box(x, y - 0.037, z, 0.05, 0.058, 0.041, mat, 0.005)
    patch(
        [
            (a[0], y - 0.06, a[1]),
            (a[0], y - 0.06 - slack, a[1] - 0.031),
            ((a[0] + b[0]) / 2, y - 0.09 - slack, min(a[1], b[1]) - drop),
            (b[0], y - 0.06 - slack, b[1] - 0.031),
            (b[0], y - 0.06, b[1]),
        ],
        mat,
        r,
    )


def cpu():
    w = 0.907
    d = pad(w, blue)
    f = -d / 2
    box(0, 0, 0.633, w - 0.038, d - 0.031, 1.004, navy, 0.027)
    side_panel(w / 2 - 0.019, d, 0.65, 0.904, ivory, silver)
    for s in (-1, 1):
        x = 0.401 * s
        box(x, f + 0.013, 0.651, 0.091, 0.127, 1.052, ivory, 0.017)
        box(x, f - 0.059, 0.627, 0.039, 0.024, 0.798, gunmetal, 0.008)
        for z in (0.189, 0.779, 1.073):
            front(x, f - 0.061, z, 0.018, 0.018, steel, n=8)
    for i in range(5):
        z = 0.367 + i * 0.145
        box(0, f + 0.005, z, 0.699, 0.086, 0.129, gunmetal, 0.012)
        box(0, f - 0.044, z, 0.644, 0.027, 0.091, ink, 0.007)
        box(-0.071, f - 0.061, z, 0.428, 0.015, 0.047, blue_led, 0.005)
        box(-0.084, f - 0.072, z + 0.014, 0.395, 0.007, 0.009, cyan_led, 0.003)
        for j in range(3):
            box(
                0.182 + j * 0.05,
                f - 0.063,
                z,
                0.023,
                0.014,
                0.023,
                light if j == 0 else (gold_led if j == 2 and i == 2 else cyan_led),
                0.004,
            )
    # Management ports and a service loop below the drive trays.
    box(0, f - 0.017, 0.235, 0.69, 0.055, 0.122, dark, 0.012)
    for i in range(7):
        x = (i - 3) * 0.092
        box(x, f - 0.044, 0.241, 0.078, 0.025, 0.058, black, 0.006)
        box(x, f - 0.062, 0.272, 0.029, 0.013, 0.013, lime_led if i % 2 else gold_led, 0.003)
    jumper((-0.276, 0.241), (-0.092, 0.241), f - 0.058, blue, 0.066, 0.035, 0.012)
    jumper((0.092, 0.241), (0.276, 0.241), f - 0.058, fiber, 0.066, 0.035, 0.012)
    box(0, f - 0.012, 1.052, 0.689, 0.082, 0.082, blue, 0.011)
    box(-0.095, f - 0.055, 1.052, 0.38, 0.018, 0.022, cyan_led)
    front(0.257, f - 0.063, 1.052, 0.022, 0.016, lime_led)
    lid(w, d, 1.148, ivory, steel)


def main(*models):
    parser = argparse.ArgumentParser()
    parser.add_argument("names", nargs="*")
    parser.add_argument("--blend", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    bank = {fn.__name__: fn for fn in models}
    layer = bpy.context.view_layer
    groups = []
    for name in args.names or bank:
        group = bpy.data.collections.new(name)
        scene.collection.children.link(group)
        groups.append(group)
        layer.active_layer_collection = layer.layer_collection.children[group.name]
        bank[name]()
        scene.render.filepath = str(OUT / (name + ".png"))
        bpy.ops.render.render(write_still=True)
        group.hide_viewport = group.hide_render = True
    if args.blend:
        save_kit(args.blend, groups)


def edge():
    w = 1.012
    d = pad(w, ocean)
    f = -d / 2
    box(0, 0, 0.376, w - 0.034, d - 0.041, 0.486, cream, 0.047)
    side_panel(w / 2 - 0.019, d, 0.378, 0.384, cream, aluminum)
    box(0, f, 0.377, 0.862, 0.036, 0.31, navy, 0.031)
    box(0, f - 0.019, 0.451, 0.768, 0.023, 0.083, ink, 0.013)
    box(-0.091, f - 0.034, 0.451, 0.517, 0.014, 0.042, sky, 0.008)
    for i in range(3):
        front(0.23 + 0.055 * i, f - 0.035, 0.448, 0.017, 0.012, lime_led if i == 2 else sky, n=16)
    for i in range(8):
        x = (i - 3.5) * 0.095
        box(x, f - 0.029, 0.307, 0.085, 0.037, 0.079, aluminum)
        box(x, f - 0.048, 0.307, 0.068, 0.023, 0.06, ink)
        box(x, f - 0.062, 0.34, 0.032, 0.014, 0.013, gold_led if i == 3 else cyan_led, 0.003)
    jumper((-0.331, 0.307), (-0.143, 0.307), f - 0.052, ocean, 0.084, 0.056)
    jumper((0.048, 0.307), (0.326, 0.307), f - 0.052, fiber, 0.109, 0.052)
    plate(0, 0, 0.568, w - 0.016, d, 0.048, ocean, 0.057, 0.007)
    plate(0, 0, 0.619, w, d, 0.079, cream, 0.057, 0.018)
    # A compact azimuth mount with continuous rotation indicators.
    x, y = -0.06, 0.073
    drum(x, y, 0.669, 0.271, 0.046, gunmetal)
    drum(x, y, 0.708, 0.232, 0.047, sky)
    drum(x, y, 0.743, 0.234, 0.048, aluminum, n=16)
    drum(x, y, 0.808, 0.139, 0.144, ocean, n=16, r2=0.092)
    box(x, y, 0.87, 0.196, 0.15, 0.185, silver, 0.038)
    for i, h in enumerate((0.178, 0.31)):
        ax, ay = 0.343, 0.041 + i * 0.169
        drum(ax, ay, 0.69, 0.058, 0.084, dark, n=12)
        drum(ax, ay, 0.727 + h / 2, 0.022, h, steel)
        drum(ax, ay, 0.723 + h, 0.031, 0.05, cream)
        drum(ax, ay, 0.762 + h, 0.023, 0.032, pilot if i else sky)
    # Pressed aluminum parabolic reflector with three radial feed struts.
    from mathutils import Vector

    pivot = bpy.data.objects.new("Downlink", None)
    bpy.context.collection.objects.link(pivot)
    pivot.location = (-0.046, 0.026, 0.911)
    pivot.rotation_euler = Vector((-0.462, -0.569, 0.762)).to_track_quat("Z", "Y").to_euler()

    def local(obj):
        obj.parent = pivot
        return obj

    def vector(r, a, dz=0):
        return (r * cos(a), r * sin(a), 0.773 * r * r + dz)

    n = 64
    rings = 12
    verts = [vector(0.348 * j / rings, tau * i / n) for j in range(1, rings + 1) for i in range(n)]
    faces = []
    for j in range(rings - 1):
        for i in range(n):
            a, b = n * j + i, n * j + (i + 1) % n
            faces.append((a, a + n, b + n, b))
    shell = local(mesh(verts, faces, ivory, 0))
    shell.modifiers.new("Dish housing", "SOLIDIFY").thickness = 0.027
    for face in shell.data.polygons:
        face.use_smooth = True
    local(ring(0, 0, 0.095, 0.341, 0.018, white))
    local(ring(0, 0, 0.087, 0.318, 0.011, ocean))
    local(ring(0, 0, 0.034, 0.208, 0.006, aluminum))
    local(drum(0, 0, 0.02, 0.093, 0.041, dark, n=12))
    for i in range(3):
        a = i * tau / 3 + 0.44
        local(patch([vector(0.295, a), (0.019 * cos(a), 0.019 * sin(a), 0.296)], steel, 0.012))
    local(drum(0, 0, 0.143, 0.026, 0.267, aluminum))
    local(drum(0, 0, 0.321, 0.065, 0.136, navy, n=12))
    local(drum(0, 0, 0.354, 0.068, 0.053, sky))
    local(drum(0, 0, 0.401, 0.045, 0.043, cream))


def switch():
    w = 1.281
    d = pad(w, teal)
    f = -d / 2
    for i in range(3):
        z = 0.243 + i * 0.202
        plate(0, 0, z, w - 0.024, d - 0.015, 0.188, gunmetal, 0.043, 0.018)
        plate(0, 0, z + 0.076, w, d, 0.048, teal, 0.03, 0.009)
        box(0, f + 0.012, z - 0.002, w - 0.126, 0.076, 0.146, black, 0.012)
        box(-0.062, f - 0.019, z - 0.005, 0.931, 0.03, 0.128, navy, 0.009)
        for s in (-1, 1):
            box(s * (w / 2 - 0.033), f + 0.03, z, 0.066, 0.127, 0.169, teal, 0.011)
            front(s * (w / 2 - 0.032), f - 0.04, z, 0.014, 0.023, silver, n=8)
        for j in range(9):
            x = -0.474 + j * 0.103
            box(x, f - 0.037, z - 0.013, 0.093, 0.022, 0.071, aluminum, 0.005)
            box(x, f - 0.052, z - 0.008, 0.078, 0.019, 0.055, ink, 0.003)
            box(
                x - 0.012,
                f - 0.046,
                z + 0.043,
                0.031,
                0.012,
                0.014,
                gold_led if (3 * i + j) % 5 == 1 else lime_led,
                0.002,
            )
        box(0.487, f - 0.032, z, 0.131, 0.018, 0.114, teal, 0.015)
        box(0.492, f - 0.046, z, 0.081, 0.019, 0.042, cyan_led)
        for j in range(6):
            box(w / 2 - 0.008, -0.164 + j * 0.065, z - 0.015, 0.016, 0.022, 0.087, black, 0.003)
    lid(w, d, 0.767, gunmetal, teal)
    for s in (-1, 1):
        box(s * 0.53, 0, 0.812, 0.084, d - 0.161, 0.018, teal)
    box(0, f - 0.004, 0.778, 1.074, 0.037, 0.034, cyan_led)
    for port1, tray1, port2, tray2, color, slack in [
        (1, 2, 0, 1, fiber, 0.039),
        (4, 2, 2, 1, yellow, 0.065),
        (6, 2, 8, 1, red, 0.046),
        (4, 1, 2, 0, blue, 0.078),
        (7, 1, 6, 0, fiber, 0.052),
        (3, 0, 5, 0, orange, 0.039),
    ]:
        jumper(
            (-0.474 + 0.103 * port1, 0.235 + 0.202 * tray1),
            (-0.474 + 0.103 * port2, 0.235 + 0.202 * tray2),
            f - 0.056,
            color,
            0.061,
            slack,
            0.014,
        )


def gpu():
    w = 0.99
    d = pad(w, grape)
    f = -d / 2
    box(0, 0, 0.651, w - 0.034, d - 0.039, 1.023, grape, 0.026)
    side_panel(w / 2 - 0.022, d, 0.644, 0.956, violet, grape)
    for s in (-1, 1):
        x = 0.452 * s
        box(x, f + 0.011, 0.644, 0.084, 0.141, 1.003, grape, 0.017)
        box(x, f - 0.064, 0.662, 0.036, 0.022, 0.932, violet, 0.009)
        for z in (0.226, 0.71, 1.08):
            front(x, f - 0.078, z, 0.013, 0.014, silver, n=8)
    # Twin blowers exhaust through a separate front bezel above the compute sleds.
    box(0, f, 0.917, 0.85, 0.059, 0.396, navy, 0.017)
    for x in (-0.207, 0.207):
        fan(x, f - 0.036, 0.919, 0.194, violet, purple_led)
    for i in range(4):
        z = 0.358 + i * 0.101
        box(0, f - 0.007, z, 0.801, 0.072, 0.091, violet, 0.012)
        box(0, f - 0.049, z, 0.737, 0.026, 0.069, ink, 0.006)
        box(-0.074, f - 0.066, z, 0.519, 0.016, 0.04, purple_led, 0.004)
        box(-0.063, f - 0.075, z + 0.006, 0.461, 0.007, 0.011, violet_led, 0.003)
        for j in range(3):
            box(
                0.229 + j * 0.047,
                f - 0.074,
                z,
                0.025,
                0.015,
                0.024,
                light if j == 0 else violet_led,
                0.004,
            )
    box(0, f - 0.013, 0.224, 0.803, 0.062, 0.113, dark, 0.012)
    for s in (-1, 1):
        for t in (1, 2, 3):
            box(s * (0.084 + 0.075 * t), f - 0.049, 0.226, 0.062, 0.029, 0.053, black)
        jumper((s * 0.159, 0.226), (s * 0.31, 0.226), f - 0.049, violet, 0.069, 0.063)
    box(0, f - 0.051, 0.227, 0.131, 0.017, 0.049, violet_led)
    lid(w, d, 1.144, grape, violet)
    for s in (-1, 1):
        box(0.407 * s, 0, 1.191, 0.031, 0.491, 0.019, violet_led)


def cache():
    w = 1.166
    d = pad(w, lime)
    f = -d / 2
    box(0, 0, 0.508, w - 0.032, d - 0.029, 0.756, green, 0.036)
    side_panel(w / 2 - 0.02, d, 0.511, 0.701, lime, green)
    box(0, f + 0.01, 0.5, 1.068, 0.078, 0.657, black, 0.027)
    for row in range(2):
        z = 0.361 + row * 0.299
        # Two banks of six lockable flash cartridges. Raised handles retain
        # their silhouette even when the bank is only a few pixels tall.
        for i in range(6):
            x = (i - 2.5) * 0.167
            box(x, f - 0.047, z, 0.151, 0.064, 0.268, gunmetal, 0.012)
            box(x, f - 0.079, z, 0.125, 0.026, 0.236, ink, 0.009)
            box(x, f - 0.103, z + 0.021, 0.084, 0.035, 0.153, lime, 0.009)
            box(x, f - 0.123, z + 0.028, 0.042, 0.014, 0.113, green, 0.005)
            box(x, f - 0.133, z + 0.033, 0.026, 0.011, 0.082, lime_led, 0.005)
            front(x, f - 0.101, z - 0.084, 0.016, 0.015, gold_led if (i + row) % 4 == 0 else light)
        for s in (-1, 1):
            box(0.535 * s, f - 0.023, z, 0.062, 0.117, 0.284, lime, 0.012)
            box(0.537 * s, f - 0.085, z, 0.031, 0.019, 0.201, silver, 0.006)
    box(0, f - 0.037, 0.854, 1.09, 0.079, 0.081, green, 0.016)
    for i in (-1, 0, 1):
        box(i * 0.281, f - 0.081, 0.855, 0.232, 0.013, 0.022, lime_led)
    lid(w, d, 0.922, lime, green)
    # Raised heat spreader along the chassis roof.
    plate(0, 0.01, 0.983, 0.906, 0.394, 0.051, green, 0.044)
    for i in range(9):
        box((i - 4) * 0.093, 0.01, 1.022, 0.056, 0.334, 0.048, lime, 0.009)


def power():
    w = 1.041
    d = pad(w, yellow)
    f = -d / 2
    box(0, 0, 0.562, w - 0.039, d - 0.059, 0.845, gunmetal, 0.026)
    box(0, 0, 0.894, w - 0.02, d - 0.027, 0.277, yellow, 0.023)
    side_panel(w / 2 - 0.023, d, 0.555, 0.756, yellow, gunmetal)
    # Front cabinet with high-contrast electrical symbol and two tray pulls.
    box(-0.174, f, 0.596, 0.601, 0.105, 0.787, yellow, 0.022)
    box(-0.169, f - 0.054, 0.673, 0.422, 0.038, 0.431, black, 0.029)
    bolt = [
        (-0.006, 0.177),
        (0.12, 0.177),
        (0.032, 0.041),
        (0.121, 0.041),
        (-0.091, -0.181),
        (-0.049, -0.031),
        (-0.138, -0.031),
    ]
    mesh(
        [(-0.169 + x, f - 0.076, 0.673 + z) for x, z in bolt],
        [tuple(reversed(range(len(bolt))))],
        yellow,
        0,
    )
    for s in (-1, 1):
        x = -0.17 + s * 0.158
        box(x, f - 0.058, 0.326, 0.227, 0.041, 0.093, dark, 0.009)
        box(x, f - 0.078, 0.333, 0.129, 0.024, 0.038, gold_led, 0.006)
    for i in range(4):
        z = 0.295 + i * 0.17
        box(0.303, f - 0.015, z, 0.313, 0.109, 0.152, navy, 0.014)
        box(0.302, f - 0.075, z, 0.251, 0.026, 0.097, ink, 0.012)
        box(0.279, f - 0.096, z, 0.149, 0.021, 0.046, gold_led, 0.007)
        box(0.4, f - 0.094, z, 0.029, 0.017, 0.039, yellow)
    box(0.297, f - 0.037, 0.933, 0.274, 0.067, 0.119, black, 0.013)
    for i in range(4):
        box(0.209 + i * 0.057, f - 0.079, 0.934, 0.027, 0.021, 0.049, lime_led if i < 3 else gold_led)
    plate(0, 0, 1.011, w, d, 0.059, dark, 0.04)
    plate(0, 0, 1.056, w, d, 0.069, yellow, 0.05, 0.015)
    for i in range(8):
        box((i - 3.5) * 0.087, 0.142, 1.092, 0.051, 0.203, 0.014, gunmetal, 0.005)
    for s in (-1, 1):
        color = red if s < 0 else rubber
        for x in (0.145, 0.364):
            drum(x * s, -0.137, 1.111, 0.08, 0.076, black, n=8)
            drum(x * s, -0.137, 1.153, 0.058, 0.061, color, n=12)
        patch(
            [
                (0.145 * s, -0.137, 1.157),
                (0.145 * s, -0.137, 1.229),
                (0.238 * s, -0.137, 1.257),
                (0.348 * s, -0.137, 1.227),
                (0.364 * s, -0.137, 1.157),
            ],
            color,
            0.027,
        )


def cool():
    w = 1.182
    d = pad(w, mint)
    f = -d / 2
    box(0, 0, 0.541, w - 0.044, d - 0.026, 0.821, ivory, 0.03)
    box(0, f, 0.69, 1.106, 0.102, 0.543, teal, 0.032)
    box(0, f - 0.04, 0.69, 1.034, 0.065, 0.489, ivory, 0.023)
    for s in (-1, 1):
        fan(s * 0.255, f - 0.076, 0.695, 0.239, mint, teal_led)
        for t in (-1, 1):
            for z in (0.48, 0.906):
                front(s * 0.255 + t * 0.211, f - 0.077, z, 0.013, 0.017, steel, n=8)
    # Intake below the twin air handlers, condenser piping at the side.
    box(0, f - 0.014, 0.301, 1.04, 0.067, 0.199, teal, 0.015)
    box(0, f - 0.046, 0.301, 0.916, 0.038, 0.169, dark, 0.014)
    for i in range(4):
        box(0, f - 0.074, 0.239 + i * 0.041, 0.877, 0.039, 0.024, teal_led if i == 2 else silver, 0.005)
    box(w / 2 - 0.021, 0.018, 0.543, 0.054, 0.532, 0.693, teal, 0.015)
    for i in range(7):
        box(w / 2 + 0.007, 0.027, 0.341 + 0.067 * i, 0.021, 0.358, 0.031, dark)
    for j, y in enumerate((-0.174, 0.145)):
        x = w / 2 + 0.054
        patch(
            [(w / 2, y, 0.215), (x, y, 0.238), (x, y, 0.481), (x, y, 0.829), (w / 2, y, 0.869)],
            mint if j == 0 else silver,
            0.029,
        )
        for z in (0.307, 0.722):
            drum(x, y, z, 0.038, 0.056, steel, n=12)
    plate(0, 0, 0.949, w, d, 0.063, mint, 0.043)
    plate(0, 0, 0.994, w, d, 0.065, white, 0.039, 0.013)
    for s in (-1, 1):
        x = 0.258 * s
        plate(x, 0, 1.027, 0.423, 0.444, 0.022, teal, 0.033, 0.006)
        for i in range(6):
            box(x, (i - 2.5) * 0.061, 1.039, 0.346, 0.033, 0.013, navy, 0.005)


def save_kit(path, groups):
    """One editable source per item, plus a linked overview that opens on load."""
    layer = bpy.context.view_layer
    layer.active_layer_collection = layer.layer_collection
    for group in groups:
        scene.collection.children.unlink(group)
        group.hide_render = group.hide_viewport = False
    scene.name = "00  |  Datacenter"
    for i, group in enumerate(groups):
        single = scene.copy()
        single.use_fake_user = True
        single.name = f"{i + 1:02}  |  {group.name}"
        single.collection.children.link(group)
        single.render.filepath = f"//renders/{group.name}.png"

    # Offset each successive row along the floor so equipment stays upright.
    columns = min(4, len(groups))
    rows = (len(groups) + columns - 1) // columns
    size = 0.38
    for i, group in enumerate(groups):
        ncols = min(columns, len(groups) - columns * (i // columns))
        x = (i % columns - (ncols - 1) / 2) * 1.626
        y = ((rows - 1) / 2 - i // columns) * 1.729 / sin(PITCH)
        inst = bpy.data.objects.new(group.name, None)
        scene.collection.objects.link(inst)
        inst.instance_type = "COLLECTION"
        inst.instance_collection = group
        inst.scale = (size,) * 3
        inst.location = (size * (x * cos(YAW) - y * sin(YAW)), size * (y * cos(YAW) + x * sin(YAW)), 0)
    gallery = cam.copy()
    gallery.data = cam.data.copy()
    gallery.name = "Lineup"
    scene.collection.objects.link(gallery)
    scene.collection.objects.unlink(cam)
    scene.camera = gallery
    gallery.data.ortho_scale = size * max(columns * 1.67, rows * 1.74)
    gallery.data.shift_y = size * 0.588 / gallery.data.ortho_scale
    scene.render.resolution_x = 384 * columns
    scene.render.resolution_y = round(
        scene.render.resolution_x * rows * 1.74 * size / gallery.data.ortho_scale
    )
    scene.render.filepath = "//renders/datacenter.png"
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.region_3d.view_perspective = "CAMERA"
            view.region_3d.view_camera_zoom = 18
            view.overlay.show_overlays = False
            view.shading.color_type = "MATERIAL"
            view.shading.show_cavity = True
    bpy.ops.wm.save_as_mainfile(filepath=str(path.resolve()), compress=True)


if __name__ == "__main__":
    main(edge, switch, cpu, gpu, cache, power, cool)
