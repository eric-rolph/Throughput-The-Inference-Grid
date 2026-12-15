"""Unlockable datacenter equipment. Run from the repository root in Blender 5.3.

The camera, shader rig and feet are shared with art/datacenter.py. Use a fresh
headless Blender process because the shared rig clears the starting scene.

blender --background --factory-startup --python-exit-code 1 --python art/innovation.py
blender --background --factory-startup --python art/innovation.py -- --blend ../Innovation.blend
blender --background --factory-startup --python art/innovation.py -- capture trainer
"""

import argparse
from math import cos, sin, pi, tau
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from datacenter import (  # noqa: E402
    scene,
    cam,
    OUT,
    PITCH,
    YAW,
    material,
    box,
    plate,
    front,
    drum,
    ring,
    part,
    patch,
    pad,
    lid,
    side_panel,
    navy,
    gunmetal,
    black,
    dark,
    silver,
    steel,
    aluminum,
    ivory,
    ink,
    light,
    pilot,
    cyan_led,
    gold_led,
    lime_led,
    sky,
)

brass = material("Reel alloy", "ffbb16", 0.46, 0.29)
gold = material("Archive yellow", "ffdc08", 0.18)
tape = material("Oxide tape", "552313", 0.13)
read = material("Read head", "ffb500", glow=2.1)
cherry = material("Trainer shroud", "ae0a44", 0.28)
rose = material("Raspberry powder coat", "fa0f61", 0.20, glow=0.18)
signal = material("Synapse", "ff1653", glow=2.6)
magenta = material("Backplane", "510935", 0.23)
blush = material("Neuron", "ff8fcb", glow=2.5)
pearl = material("Hologram enamel", "fffafe", 0.27, 0.19)
aqua = material("Projection line", "36fff5", glow=3.5)
laser = material("Volume / Cyan", "00dcea", 0.14, glow=0.79)
indigo = material("Volume / Blue", "00749b", 0.09, glow=0.61)
glacier = material("Volume / Upper face", "00f1ff", 0.1, glow=1.6)
amber = material("Optical flame", "ff5400", 0.16, glow=0.22)
ember = material("Spine alloy", "b33508", 0.34)
optic = material("Light pipe", "ff6000", glow=3.3)
core = material("Light pipe core", "ffbf38", glow=4.6)
emerald = material("Magnetic collar", "00a668", 0.22)
deep = material("Flywheel casing", "045355", 0.38)
jade = material("Induction lamp", "16ff78", glow=2.6)


def main(*models):
    parser = argparse.ArgumentParser()
    parser.add_argument("names", nargs="*", help="Optional subset of model names")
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


def bezel(x, y, z, r, thick, mat):
    ring(x, y, z, r, thick, mat).rotation_euler.x = pi / 2


def orb(x, y, z, r, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=r, location=(x, y, z))
    obj = part(bpy.context.object, mat, 0)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def capture():
    width = 1.164
    depth = pad(width, brass)
    f = -depth / 2
    box(0, 0, 0.57, width - 0.038, depth - 0.038, 0.879, gunmetal, 0.032)
    side_panel(width / 2 - 0.022, depth, 0.589, 0.759, gold, brass)
    # Yellow transport casing sits above a removable pair of archive trays.
    box(0, f + 0.018, 0.736, 1.116, 0.107, 0.618, gold, 0.024)
    box(0, f - 0.042, 0.747, 1.033, 0.049, 0.512, ink, 0.031)
    box(0, f - 0.069, 0.767, 0.971, 0.028, 0.424, tape, 0.024)
    for s in (-1, 1):
        x = 0.267 * s
        box(x, f - 0.01, 0.297, 0.52, 0.116, 0.207, brass, 0.018)
        box(x, f - 0.074, 0.297, 0.458, 0.039, 0.153, black, 0.014)
        box(x, f - 0.109, 0.327, 0.38, 0.062, 0.046, silver, 0.013)
        for i in range(4):
            box(
                x + (i - 1.5) * 0.076,
                f - 0.106,
                0.261,
                0.056,
                0.019,
                0.023,
                read if i < 3 else light,
                0.005,
            )
    # A loaded and a partially empty magnetic spool. Circular cutouts and
    # locking spindles stay legible even when the transport is 64 pixels wide.
    for s in (-1, 1):
        x = 0.257 * s
        z = 0.824
        front(x, f - 0.086, z, 0.236, 0.047, black, 64)
        front(x, f - 0.131, z, 0.183 if s < 0 else 0.136, 0.065, tape, 64)
        front(x, f - 0.165, z, 0.226, 0.032, brass, 64)
        front(x, f - 0.184, z, 0.209, 0.016, gold, 64)
        bezel(x, f - 0.193, z, 0.211, 0.009, read)
        for i in range(6):
            a = tau * i / 6 + s * 0.24
            u = x + 0.134 * cos(a)
            h = z + 0.134 * sin(a)
            front(u, f - 0.195, h, 0.051, 0.012, tape, 24)
            front(u, f - 0.203, h, 0.041, 0.011, ink, 24)
        front(x, f - 0.205, z, 0.081, 0.031, gunmetal)
        front(x, f - 0.226, z, 0.056, 0.024, ivory, n=12)
        front(x, f - 0.243, z, 0.027, 0.016, black, n=8)
        front(0.397 * s, f - 0.156, 0.568, 0.044, 0.064, silver, n=20)
        front(0.397 * s, f - 0.196, 0.568, 0.019, 0.037, black, n=20)
    patch(
        [
            (-0.432, f - 0.151, 0.76),
            (-0.431, f - 0.151, 0.543),
            (-0.279, f - 0.151, 0.495),
            (0, f - 0.151, 0.506),
            (0.274, f - 0.151, 0.495),
            (0.431, f - 0.151, 0.543),
            (0.396, f - 0.151, 0.75),
        ],
        tape,
        0.017,
    )
    box(0, f - 0.127, 0.525, 0.31, 0.156, 0.104, dark, 0.021)
    box(0, f - 0.203, 0.534, 0.225, 0.026, 0.056, gold, 0.014)
    front(0, f - 0.123, 0.72, 0.049, 0.098, black)
    front(0, f - 0.179, 0.72, 0.031, 0.023, pilot)
    lid(width, depth, 1.055, gold, brass)
    for s in (-1, 1):
        box(0.433 * s, 0.018, 1.102, 0.058, 0.389, 0.029, gunmetal, 0.008)


def trainer():
    width = 1.047
    depth = pad(width, rose)
    f = -depth / 2
    # A dark, almost floating optical processor between two cooling manifolds.
    box(0, 0, 0.621, width - 0.062, depth - 0.055, 0.965, magenta, 0.047)
    side_panel(width / 2 - 0.034, depth, 0.648, 0.892, rose, cherry)
    box(0, f + 0.009, 0.667, 0.93, 0.133, 0.904, black, 0.043)
    for s in (-1, 1):
        x = s * 0.453
        box(x, f + 0.023, 0.641, 0.136, 0.177, 0.977, cherry, 0.029)
        box(x, f - 0.062, 0.65, 0.093, 0.048, 0.831, rose, 0.014)
        box(x, f - 0.093, 0.737, 0.024, 0.018, 0.524, signal)
        for z in (0.296, 1.058):
            front(x, f - 0.099, z, 0.021, 0.02, silver, n=8)
        for i in range(2):
            z = 0.278 + i * 0.124
            box(0.178 * s, f - 0.074, z, 0.331, 0.067, 0.103, rose, 0.016)
            box(0.178 * s, f - 0.11, z, 0.277, 0.031, 0.06, ink, 0.006)
            box(0.203 * s, f - 0.126, z, 0.18, 0.017, 0.028, signal, 0.004)
            front(0.085 * s, f - 0.131, z, 0.013, 0.009, light)
    box(0, f - 0.068, 0.773, 0.709, 0.112, 0.562, cherry, 0.033)
    box(0, f - 0.126, 0.776, 0.656, 0.045, 0.498, magenta, 0.036)
    box(0, f - 0.147, 0.776, 0.609, 0.026, 0.459, ink, 0.022)
    # Three-layer neural mesh raised off the glass. Alternating dark contact
    # rings separate nodes from their luminous traces at small scale.
    layers = [
        [(-0.221, 0.666), (-0.221, 0.879)],
        [(0, 0.601), (0, 0.773), (0, 0.945)],
        [(0.221, 0.666), (0.221, 0.879)],
    ]
    for left, right in zip(layers, layers[1:]):
        for x0, z0 in left:
            for x1, z1 in right:
                patch([(x0, f - 0.17, z0), (x1, f - 0.17, z1)], signal, 0.0103)
    for j, layer in enumerate(layers):
        for x, z in layer:
            r = 0.052 if j == 1 and z == 0.773 else 0.041
            front(x, f - 0.178, z, r + 0.012, 0.016, cherry)
            orb(x, f - 0.194, z, r, light if j == 1 else blush)
    lid(width, depth, 1.127, rose, magenta)
    for s in (-1, 1):
        box(0.379 * s, 0.034, 1.17, 0.082, 0.468, 0.04, cherry)
        box(0.379 * s, 0.013, 1.192, 0.036, 0.389, 0.016, signal)
    box(0, f - 0.089, 1.083, 0.572, 0.035, 0.034, signal)


def projection_shader(mat, bottom, top):
    """Each cube lights from its lower edge, independently of its world position."""
    tree = mat.node_tree
    coord = tree.nodes.new("ShaderNodeTexCoord")
    split = tree.nodes.new("ShaderNodeSeparateXYZ")
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    coord.location, split.location, ramp.location = (-900, 80), (-700, 80), (-490, 80)
    ramp.color_ramp.elements[0].color = (*bottom, 1)
    ramp.color_ramp.elements[1].color = (*top, 1)
    ramp.color_ramp.interpolation = "EASE"
    tree.links.new(coord.outputs["Generated"], split.inputs[0])
    tree.links.new(split.outputs["Z"], ramp.inputs["Fac"])
    shader = tree.nodes["Principled BSDF"]
    for socket in ("Base Color", "Emission Color"):
        tree.links.new(ramp.outputs["Color"], shader.inputs[socket])


def projected_cube(offset, z, size):
    """A suspended solid-lit voxel with independently shaded face planes."""
    x, y = offset * cos(YAW), offset * sin(YAW)
    turn = YAW - pi / 4
    obj = box(x, y, z, size, size, size, laser, 0.013, turn)
    obj.data.materials.append(indigo)
    obj.data.materials.append(glacier)
    obj.data.update()
    for p in obj.data.polygons:
        p.material_index = 2 if p.normal.z > 0.5 else (1 if p.normal.x > 0.5 else 0)

    def local(a, b, c):
        return (
            x + size * (a * cos(turn) - b * sin(turn)),
            y + size * (a * sin(turn) + b * cos(turn)),
            z + size * c,
        )

    for s in (-0.5, 0.5):
        for t in (-0.5, 0.5):
            patch([local(s, t, -0.5), local(s, t, 0.5)], aqua, 0.008)
            patch([local(s, -0.5, t), local(s, 0.5, t)], aqua, 0.008)
            patch([local(-0.5, s, t), local(0.5, s, t)], aqua, 0.008)
            for u in (-0.5, 0.5):
                orb(*local(s, t, u), 0.011, light)
    # Fine scan bars sit proud of the two visible facets.
    for t in (-0.31, -0.17):
        patch([local(0.504, -0.365, t), local(0.504, 0.365, t)], sky, 0.004)
        patch([local(-0.365, -0.504, t), local(0.365, -0.504, t)], aqua, 0.004)


def registry():
    projection_shader(laser, (0.01, 1.2, 1.04), (0, 0.254, 0.78))
    projection_shader(indigo, (0, 0.42, 0.74), (0, 0.045, 0.19))
    w = 1.117
    d = pad(w, pearl)
    f = -d / 2
    plate(0, 0, 0.209, w - 0.032, d - 0.024, 0.156, pearl, 0.089, 0.019)
    plate(0, 0, 0.262, w - 0.01, d, 0.054, sky, 0.073, 0.012)
    plate(0, 0, 0.308, w - 0.007, d, 0.077, dark, 0.061, 0.015)
    box(0, f - 0.009, 0.215, 0.574, 0.037, 0.079, black, 0.016)
    for i in range(6):
        box((i - 2.5) * 0.079, f - 0.033, 0.218, 0.057, 0.016, 0.022, light if i % 3 == 0 else cyan_led)
    # Pearl end caps flank a dark projection bed. The hologram stack follows
    # screen-space horizontal, with two lower voxels and one larger master.
    for s in (-1, 1):
        x = 0.47 * s
        plate(x, 0, 0.356, 0.18, d + 0.012, 0.176, pearl, 0.054, 0.019)
        plate(x, 0, 0.444, 0.112, d - 0.227, 0.033, aluminum, 0.034, 0.009)
        box(x, 0, 0.463, 0.043, d - 0.299, 0.014, sky)
        box(x, f - 0.014, 0.336, 0.099, 0.018, 0.066, navy)
        front(x, f - 0.029, 0.347, 0.019, 0.015, cyan_led)
        drum(0.203 * s, 0.001, 0.355, 0.178, 0.036, ink)
        ring(0.203 * s, 0.001, 0.378, 0.143, 0.012, sky)
        ring(0.203 * s, 0.001, 0.386, 0.078, 0.008, aqua)
        for dx in (-0.104, 0.104):
            patch([(0.203 * s + dx, 0.04, 0.39), (0.203 * s + dx, 0.04, 0.525)], sky, 0.007)
        for i in range(2):
            x = s * (0.269 + i * 0.085)
            orb(x * cos(YAW), x * sin(YAW), 1.047 - i * 0.039, 0.012 + 0.003 * i, aqua)
    projected_cube(-0.239, 0.664, 0.296)
    projected_cube(0.239, 0.664, 0.296)
    projected_cube(0, 1.175, 0.325)


def relay():
    w = 1.22
    d = pad(w, amber)
    f = -d / 2
    box(0, 0, 0.552, w - 0.04, d - 0.031, 0.835, dark, 0.034)
    side_panel(w / 2 - 0.023, d, 0.557, 0.749, amber, ember)
    for z in (0.213, 0.339):
        plate(0, 0, z, w - 0.019, d, 0.112, amber, 0.05, 0.012)
        box(0, f - 0.008, z, 0.994, 0.057, 0.093, black, 0.009)
        for j in range(10):
            x = (j - 4.5) * 0.095
            box(x, f - 0.038, z, 0.082, 0.024, 0.065, silver, 0.007)
            box(x, f - 0.056, z, 0.065, 0.022, 0.044, ink, 0.006)
            box(x, f - 0.071, z, 0.041, 0.014, 0.018, optic if j % 3 else light, 0.003)
    # Fan-out from a single photonic coupler into two banks of three fibers.
    # The raised light cores sit above an orange protective jacket.
    box(0, f + 0.006, 0.698, 1.122, 0.081, 0.543, ember, 0.041)
    box(0, f - 0.024, 0.691, 1.056, 0.066, 0.504, ink, 0.039)
    for s in (-1, 1):
        x = 0.506 * s
        box(x, f - 0.066, 0.688, 0.105, 0.109, 0.466, gunmetal, 0.014)
        for t in (-1, 0, 1):
            z = 0.691 + t * 0.159
            box(x, f - 0.113, z, 0.092, 0.04, 0.103, amber, 0.011)
            box(x, f - 0.146, z, 0.047, 0.027, 0.052, gold_led)
            path = [
                (0.464 * s, f - 0.111, z),
                (0.345 * s, f - 0.138, z),
                (0.172 * s, f - 0.134, 0.691 + t * 0.066),
                (0.069 * s, f - 0.131, 0.691 + t * 0.05),
            ]
            patch(path, optic, 0.027)
            patch([(a, b - 0.023, c + 0.008) for a, b, c in path], core, 0.009)
    front(0, f - 0.126, 0.688, 0.151, 0.087, ember, n=8)
    front(0, f - 0.182, 0.688, 0.126, 0.072, amber, n=8)
    front(0, f - 0.223, 0.688, 0.088, 0.044, ink, n=8)
    front(0, f - 0.253, 0.688, 0.064, 0.027, core, n=4)
    lid(w, d, 0.989, amber, ember)
    for s in (-1, 1):
        x = 0.479 * s
        box(x, 0.018, 1.035, 0.113, 0.399, 0.063, gunmetal, 0.017)
        box(x, 0.018, 1.072, 0.058, 0.308, 0.021, optic, 0.009)
        box(x, f - 0.015, 0.996, 0.158, 0.041, 0.048, gold_led)


def battery():
    w = 1.034
    d = pad(w, deep)
    f = -d / 2
    plate(0, 0, 0.189, w - 0.018, d, 0.111, emerald, 0.099, 0.012)
    drum(0, 0, 0.236, 0.45, 0.163, deep, n=16)
    drum(0, 0, 0.262, 0.492, 0.076, silver, n=16)
    drum(0, 0, 0.645, 0.344, 0.779, black, n=48)
    # Three exposed flywheel rotors and bright induction coils.
    for i in range(3):
        z = 0.392 + 0.247 * i
        drum(0, 0, z, 0.439, 0.219, dark, n=64, b=0.017)
        drum(0, 0, z, 0.452, 0.131, emerald, n=64)
        drum(0, 0, z, 0.46, 0.066, jade, n=64)
        for s in (-1, 1):
            ring(0, 0, z + s * 0.081, 0.446, 0.015, deep)
            ring(0, 0, z + s * 0.117, 0.358, 0.012, lime_led)
    for s in (-1, 1):
        for t in (-1, 1):
            x, y = 0.405 * s, 0.224 * t
            plate(x, y, 0.669, 0.106, 0.102, 0.789, deep, 0.024, 0.016)
            box(x, y + t * 0.054, 0.653, 0.05, 0.023, 0.628, aluminum, 0.01)
            for z in (0.332, 0.953):
                drum(x, y, z, 0.082, 0.085, steel, n=8)
    # Magnetic bearing and cooling louvers, visible from the gallery camera.
    drum(0, 0, 1.022, 0.491, 0.103, deep, n=16)
    drum(0, 0, 1.074, 0.472, 0.054, emerald, n=32)
    drum(0, 0, 1.109, 0.369, 0.039, black, n=48)
    ring(0, 0, 1.124, 0.334, 0.019, jade)
    for i in range(16):
        a = tau * i / 16
        box(0.241 * cos(a), 0.241 * sin(a), 1.131, 0.114, 0.049, 0.028, aluminum, 0.008, a + 0.24)
    drum(0, 0, 1.142, 0.157, 0.031, deep, n=16)
    drum(0, 0, 1.165, 0.118, 0.043, emerald, n=12)
    drum(0, 0, 1.192, 0.051, 0.031, jade, n=12)
    box(0, f - 0.092, 0.218, 0.407, 0.096, 0.113, navy, 0.021)
    for j in range(5):
        box((j - 2) * 0.063, f - 0.149, 0.222, 0.043, 0.017, 0.058, jade if j < 4 else steel)


def save_kit(path, groups):
    """Link the same model collections into sprite scenes and a 3+2 gallery."""
    layer = bpy.context.view_layer
    layer.active_layer_collection = layer.layer_collection
    for group in groups:
        scene.collection.children.unlink(group)
        group.hide_render = group.hide_viewport = False
    scene.name = "00  |  Innovation"
    for i, group in enumerate(groups):
        single = scene.copy()
        single.use_fake_user = True
        single.name = f"{i + 1:02}  |  {group.name}"
        single.collection.children.link(group)
        single.render.filepath = f"//renders/{group.name}.png"

    # Space the rows along the floor to keep all instances level even in a
    # perspective viewport. The gallery camera itself remains orthographic.
    columns = min(3, len(groups))
    rows = (len(groups) + columns - 1) // columns
    size = 0.38
    for i, group in enumerate(groups):
        row, column = divmod(i, columns)
        ncols = min(columns, len(groups) - columns * row)
        x = (column - (ncols - 1) / 2) * 1.626
        y = ((rows - 1) / 2 - row) * 1.729 / sin(PITCH)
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
    scene.render.filepath = "//renders/innovation.png"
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
    main(capture, trainer, registry, relay, battery)
