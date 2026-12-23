# Orbital art

The eight hardware models and cargo shuttle were modeled procedurally in Blender 5.3.1 and rendered with Cycles. The camera, materials, geometry and render settings are in `hardware.py` and `shuttle.py`. The floor, cables, thruster plumes, packet trails and status effects are drawn at runtime in `dist/orbital/board.js`.

The game bundles Saira and Orbitron via Fontsource. The SIL Open Font License texts and copyright notices are included in `dist/orbital/art/` and in the offline HTML.

## Orbital sky

The built-in OpenAI image generation tool produced `dist/orbital/art/orbit.png` using the following prompt. The sky is a static background behind the game board.

> Use case: stylized-concept. Asset type: ultrawide 16:9 game environment matte painting, background only, no gameplay elements. Looking down from low orbit over the night side of an Earth-like planet. A vast expanse of dark ink navy space with tiny pinpoint stars, delicate cobalt and deep teal cosmic dust and a faint distant crescent moon at top right. On the LEFT edge a magnificent close planet surface curves across the LOWER THIRD of the frame, receding towards the lower right, the glowing thin atmospheric rim starts at upper left edge, gracefully sweeping down towards bottom right. A soft warm apricot sunrise grazing the horizon on the far left, deep cool blue shadow, fine intricate delicate networks of amber city lights and misty swirling clouds on the dark planet surface. Serene quiet sci-fi, exquisite detail, high-end game key art, subtle painterly brushwork, crisp elegant cinematic composition. The middle will be covered with a station later, keep the middle and upper area very dark midnight navy, subdued contrast, beautiful detail at the edges only. No foreground objects, no vehicles, no stations, no text, no graphics, no UI, no grid. Landscape wide.

## Orbital Factory

The seven factory models use the geometry in `works.py` and the Blender primitives, materials and lights in `hardware.py`. Their transparent renders live in `dist/works/props/`. The game draws conveyors, routers, parcels, deck plating and visual effects on the canvas. Barlow Condensed and Space Grotesk are bundled via Fontsource. The SIL Open Font License notices ship in `dist/works/` and in the offline game.

The built-in OpenAI image generation tool created the static background in `dist/works/sky.png` from this prompt.

> Use case: stylized-concept. Create an edge-to-edge 16:9 ultrawide landscape BACKGROUND layer for a premium, beautifully art-directed sci-fi automation game. View from a station looking down steeply toward a distant enormous turquoise blue planet below, a few sunlit drifting rocky asteroids, little pieces of faraway space dock machinery with tiny navigation lights, deep midnight cerulean and dark indigo shadow. Exquisite stylized digital matte painting, hand-painted, chunky faceted silhouettes, illustrated sci-fi concept art with a hint of graphic novel. Dramatic warm apricot and coral light from upper left catching the top edges of space rocks. Sliver of a vast planet, bright very thin glowing aquamarine atmosphere along a curved diagonal from upper left edge down to lower right, nearly-black ocean and subtle dark blue clouds on planet surface below. Delicate amber city lights on the planet below. A few small interesting clusters of irregular asteroids close to the FAR LEFT and FAR RIGHT and bottom corners to frame the extreme margins. Sparse stars and cosmic gas mist above. Keep center, top and lower middle mostly dark, shadowy, clean and uncluttered. Subject is the background space only. No giant centerpiece, no large ship, no foreground platform, no machinery in middle. No horizon line with ground. No interface, no text, no border. Visible edges matter most. Cinematic wide.

## Data Center

`datacenter.py` builds the gateway, switch, CPU and GPU racks, cache, UPS and cooling unit from Blender geometry with the shared materials and rig in `hardware.py`. The seven transparent Cycles renders are in `dist/network/props/`. The equipment gallery and individual camera scenes can be saved with the generator's `--blend` option. `hall.js` draws the raised floor, cable paths and packet animation in the browser. This edition uses the same licensed Barlow Condensed and Space Grotesk fonts as Orbital Factory.

The research tree adds five Blender models from `innovation.py`. The recorder, trainer, registry, optical spine and flywheel use the same camera and lighting as the starter equipment. The generator writes transparent sprites to `dist/network/props/`. Its optional Blender project contains the five scenes and a gallery.

## Rebuild the renders

Use a new background Blender 5.3 process, from the repository root. The factory kit contains a gallery and seven individual scenes.

```sh
blender --background --factory-startup --python-exit-code 1 --python art/datacenter.py -- --blend Datacenter.blend
blender --background --factory-startup --python-exit-code 1 --python art/innovation.py -- --blend Innovation.blend
blender --background --factory-startup --python-exit-code 1 --python art/works.py -- --blend Works.blend
blender --background --factory-startup --python-exit-code 1 --python art/hardware.py -- --blend hardware.blend
blender --background --factory-startup --python-exit-code 1 --python art/shuttle.py
```
