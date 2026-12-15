"""Render the cargo shuttle with the orbital hardware camera and studio.

blender --background --factory-startup --python-exit-code 1 --python art/shuttle.py
"""

import sys
from math import pi
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hardware import (  # noqa: E402
    OUT,
    black,
    blue,
    box,
    cam,
    cyan_led,
    dark,
    drum,
    gold_led,
    light,
    material,
    mesh,
    pilot,
    scene,
    silver,
    steel,
    white,
    yellow,
)

scene.render.resolution_x = scene.render.resolution_y = 512
cam.data.ortho_scale = 5.42
cam.data.shift_x = -0.065
cam.data.shift_y = 0.045
azure = material("Cobalt", "125ec3", 0.35)
glass = material("Cockpit", "ff7200", 0, 0.28, 1.3)
glass.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.035


def shell(sections, mat, y=0, bevel=0.024):
    """Loft a faceted hull through transverse sections from tail to nose."""
    verts = []
    for x, w, low, high, cut in sections:
        verts.extend(
            (x, y + u, v)
            for u, v in (
                (-w + cut, low),
                (w - cut, low),
                (w, low + cut),
                (w, high - cut),
                (w - cut, high),
                (-w + cut, high),
                (-w, high - cut),
                (-w, low + cut),
            )
        )
    faces = [tuple(reversed(range(8))), tuple(range(len(verts) - 8, len(verts)))]
    for i in range(0, len(verts) - 8, 8):
        for j in range(8):
            a, b = i + j, i + (j + 1) % 8
            faces.append((a, b, b + 8, a + 8))
    mesh(verts, faces, mat, bevel)


def blade(points, z, h, mat):
    n = len(points)
    pts = [(x, y, z0) for z0 in (z, z + h) for x, y in points]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces.extend((i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n))
    mesh(pts, faces, mat, 0.016)


# Double-deck fuselage, stepped upper armor and cockpit.
shell(
    [
        (-1.98, 0.35, -0.25, 0.27, 0.12),
        (-1, 0.52, -0.36, 0.37, 0.15),
        (1.3, 0.52, -0.34, 0.27, 0.14),
        (2.52, 0.23, -0.19, 0.03, 0.068),
    ],
    dark,
)
shell(
    [
        (-1.86, 0.35, 0.08, 0.39, 0.08),
        (-0.82, 0.484, 0.08, 0.53, 0.135),
        (0.95, 0.52, 0.038, 0.47, 0.139),
        (1.45, 0.51, 0.031, 0.377, 0.14),
        (2.55, 0.229, -0.084, 0.091, 0.078),
    ],
    white,
)
shell(
    [
        (-1.69, 0.14, 0.325, 0.449, 0.04),
        (-0.8, 0.19, 0.485, 0.577, 0.042),
        (0.645, 0.184, 0.412, 0.518, 0.044),
    ],
    azure,
)
shell(
    [
        (0.517, 0.287, 0.362, 0.535, 0.068),
        (0.886, 0.386, 0.317, 0.69, 0.104),
        (1.276, 0.373, 0.255, 0.628, 0.108),
        (1.977, 0.293, 0.181, 0.249, 0.03),
    ],
    black,
)
shell(
    [
        (0.747, 0.276, 0.38, 0.588, 0.079),
        (0.95, 0.343, 0.387, 0.713, 0.107),
        (1.25, 0.331, 0.342, 0.663, 0.102),
        (1.857, 0.254, 0.23, 0.308, 0.032),
    ],
    glass,
)
shell([(1.051, 0.36, 0.369, 0.717, 0.109), (1.123, 0.36, 0.369, 0.706, 0.109)], dark, bevel=0.012)
box(2.511, 0, -0.087, 0.049, 0.291, 0.079, black)
box(2.548, 0, -0.078, 0.024, 0.218, 0.038, light)
for i in range(5):
    box(-0.83 + i * 0.165, 0, 0.583 - i * 0.006, 0.071, 0.264, 0.039, dark)

for s in (-1, 1):
    y = 0.787 * s

    # Wing leading edge sweeps back to a small upturned tip.
    def wing(points, z, h, mat):
        blade([(x, s * y) for x, y in points[::s]], z, h, mat)

    wing([(-0.95, 0.38), (1.278, 0.43), (-1.152, 1.856), (-1.644, 1.856)], -0.135, 0.139, white)
    wing([(-1.52, 1.548), (-0.646, 1.548), (-1.152, 1.856), (-1.644, 1.856)], -0.146, 0.185, azure)
    wing([(-1.273, 1.285), (-0.268, 1.287), (-0.451, 1.38), (-1.344, 1.38)], 0.0, 0.027, blue)
    shell(
        [
            (-1.902, 0.039, 0.234, 0.322, 0.014),
            (-1.588, 0.055, -0.022, 0.302, 0.017),
            (-1.117, 0.054, -0.036, 0.061, 0.021),
        ],
        azure,
        s * 1.808,
    )
    box(-1.806, s * 1.81, 0.323, 0.143, 0.069, 0.042, pilot if s < 0 else cyan_led)
    # Armored pods with removable modular cargo bins.
    shell(
        [
            (-1.626, 0.354, -0.295, 0.329, 0.109),
            (0.174, 0.373, -0.3, 0.33, 0.116),
            (0.815, 0.29, -0.177, 0.151, 0.102),
        ],
        azure,
        y,
    )
    shell(
        [
            (0.184, 0.382, -0.235, 0.316, 0.097),
            (0.769, 0.3, -0.164, 0.16, 0.08),
            (0.941, 0.265, -0.123, 0.102, 0.073),
        ],
        white,
        y,
    )
    shell([(0.789, 0.296, -0.158, 0.166, 0.087), (0.879, 0.282, -0.143, 0.14, 0.078)], blue, y)
    for i in range(3):
        x = -1.45 + i * 0.551
        shell([(x, 0.381, -0.219, 0.401, 0.073), (x + 0.5, 0.381, -0.219, 0.401, 0.073)], white, y)
        box(x + 0.239, y, 0.411, 0.32, 0.316, 0.035, steel, 0.01)
        box(x + 0.239, y, 0.432, 0.216, 0.243, 0.017, silver, 0.004)
        box(x + 0.239, y + s * 0.382, 0.086, 0.402, 0.029, 0.162, azure)
        box(x + 0.239, y + s * 0.403, 0.095, 0.221, 0.019, 0.038, cyan_led)
    box(-1.475, y, 0.125, 0.107, 0.752, 0.613, blue, 0.025)
    # Aft nozzles, visible thrust rings, and ion exhaust roots.
    for x, r, length, mat in [
        (-1.707, 0.346, 0.366, dark),
        (-1.787, 0.368, 0.134, blue),
        (-1.937, 0.306, 0.238, steel),
        (-2.025, 0.32, 0.094, black),
        (-2.133, 0.267, 0.168, cyan_led),
        (-2.218, 0.286, 0.079, dark),
        (-2.338, 0.205, 0.208, cyan_led),
        (-2.454, 0.134, 0.084, light),
    ]:
        engine = drum(x, y, 0.02, r, length, mat, b=0.009, n=12)
        engine.rotation_euler.y = pi / 2
    box(-1.873, y, 0.344, 0.221, 0.156, 0.043, yellow)
    # Nose marker lights.
    box(1.246, 0.502 * s, -0.008, 0.262, 0.046, 0.077, black)
    box(1.282, 0.53 * s, -0.008, 0.147, 0.038, 0.031, gold_led)
scene.render.filepath = str(OUT / "shuttle.png")
bpy.ops.render.render(write_still=True)
