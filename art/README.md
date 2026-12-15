# Orbital art

The eight hardware models and cargo shuttle were modeled procedurally in Blender 5.3.1 and rendered with Cycles. The camera, materials, geometry and render settings are in `hardware.py` and `shuttle.py`. The floor, cables, thruster plumes, packet trails and status effects are drawn at runtime in `dist/board.js`.

The game bundles Saira and Orbitron via Fontsource. The SIL Open Font License texts and copyright notices are included in `dist/art/` and in the offline HTML.

## Orbital sky

The built-in OpenAI image generation tool produced `dist/art/orbit.png` using the following prompt. The sky is a static background behind the game board.

> Use case: stylized-concept. Asset type: ultrawide 16:9 game environment matte painting, background only, no gameplay elements. Looking down from low orbit over the night side of an Earth-like planet. A vast expanse of dark ink navy space with tiny pinpoint stars, delicate cobalt and deep teal cosmic dust and a faint distant crescent moon at top right. On the LEFT edge a magnificent close planet surface curves across the LOWER THIRD of the frame, receding towards the lower right, the glowing thin atmospheric rim starts at upper left edge, gracefully sweeping down towards bottom right. A soft warm apricot sunrise grazing the horizon on the far left, deep cool blue shadow, fine intricate delicate networks of amber city lights and misty swirling clouds on the dark planet surface. Serene quiet sci-fi, exquisite detail, high-end game key art, subtle painterly brushwork, crisp elegant cinematic composition. The middle will be covered with a station later, keep the middle and upper area very dark midnight navy, subdued contrast, beautiful detail at the edges only. No foreground objects, no vehicles, no stations, no text, no graphics, no UI, no grid. Landscape wide.
