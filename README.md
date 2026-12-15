# Throughput · The Inference Grid

Run a data center in orbit. The fleet needs a flight model, your racks are getting hot, and the next solar flare is twelve seconds away.

The default game is a browser edition built with Canvas, Web Audio and Blender-rendered hardware. It has a new simulation and campaign. The earlier Unity builder is preserved as **Classic** in `unity/` and `dist/classic/`.

## Play locally

Open `dist/index.html` directly in a modern browser. To play both editions, run the following from the project root and open [the station](http://127.0.0.1:8080/) or [Classic](http://127.0.0.1:8080/classic/).

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

To make a single offline copy of the orbital game, use Node 24 or later. No package install is needed.

```sh
node tools/pack.mjs Throughput.html
```

### First shift

1. Place a CPU rack on the highlighted chevrons for a 25% output bonus. Select any building to inspect, upgrade or move it. Planning has no timer. Move and undo are free here.
2. Start the shift. Reach the total job quota before time runs out. In later contracts, GPU work counts toward both targets.
3. Boost during rush hour, or spend that same charge on Vent to prevent a shutdown. Click a gold Route marker to take extra jobs and credits in exchange for 20°C of heat.
4. Cash out after meeting the quota or keep earning. Each shift awards a star for completion, one for avoiding thermal shutdowns and one for exceeding the quota by 20%. The optional higher load raises the total quota by 25% for 550 extra credits.
5. Read the next forecast before choosing a perk. After six contracts, continue into endless play. Retry restores the grid and budget from the start of the current contract.

Use power hubs to extend coverage. Overlapping hubs share load. Uplinks supply bandwidth throughout the station. Coolers work best up close. Snowflake plates reduce rack temperature by 18°C. A rack loses output at 70°C and 90°C, then shuts down for five seconds at 100°C.

Campaign and Daily Challenge use separate local saves. Daily layouts, demand and hazards are seeded by the UTC day. In-progress daily saves persist until you start a new challenge. Reloading a live shift pauses it. Browser storage can be unavailable or cleared, especially on local files and in private windows.

| Control | Action |
| --- | --- |
| Click or tap | Place hardware, select a building or take a priority route |
| Drag, wheel or camera buttons | Pan and zoom |
| Shift + click | Target the deck behind tall buildings |
| 1–7, arrows, Enter | Select hardware, target a tile and interact |
| Space, X | Start or pause, cycle 1× / 2× / 3× |
| B, V, E | Boost, vent, take a priority route |
| H, P | Toggle the heat and power views |
| R, F | Rotate, recenter |
| Esc, right click | Cancel selection |
| Ctrl Z | Undo a planning edit |
| M, ? | Mute, operator guide |

## Project map

| Path | Purpose |
| --- | --- |
| `dist/sim.js` | Deterministic 10 Hz simulation, power flow, contracts, hazards, perks and save state |
| `dist/board.js` | Isometric projection, picking, cached deck geometry, packets and effects |
| `dist/game.js`, `dist/style.css`, `dist/index.html` | Input, camera controls, HUD, local saves and accessibility settings |
| `dist/audio.js` | Original adaptive score and synthesized sound effects |
| `art/`, `dist/art/` | Blender generators, renders, space background and licensed fonts |
| `Tests/orbit.test.cjs`, `Tests/playthrough.py` | Simulation regressions and full Chrome acceptance run |
| `unity/`, `dist/classic/`, `Tests/SimTests/` | Classic Unity project, committed WebGL player and NUnit regressions |
| `docs/DESIGN2.md`, `docs/BUILDSPEC.md`, `docs/DESIGN.md` | Historical design notes for earlier versions |

### Verify

```sh
node --test Tests/orbit.test.cjs
dotnet test Tests/SimTests/Throughput.SimTests.csproj --configuration Release
```

The optional browser test requires Python Playwright and installed Chrome. It uses the controls to move and upgrade hardware, recover an active save, clear the campaign and enter endless mode. Supply a path to test the packed game and an optional directory for screenshots.

```sh
python Tests/playthrough.py
python Tests/playthrough.py Throughput.html screenshots
```

### Rebuild the art

Use a new background Blender process. The scripts initialize a fresh scene. The kit contains a lineup and eight separate camera-ready hardware scenes. The shuttle has its own generator. See [art credits and the original background prompt](art/README.md).

```sh
blender --background --factory-startup --python-exit-code 1 --python art/hardware.py -- --blend hardware.blend
blender --background --factory-startup --python-exit-code 1 --python art/shuttle.py
```

### Build Classic and deploy

Classic uses Unity 6000.3 LTS with WebGL Build Support. From the project root, use the Unity executable for your platform.

```sh
Unity.exe -batchmode -quit -projectPath unity -executeMethod BuildScript.BuildWebGL
```

The build target is isolated under `dist/classic/`. The Cloudflare Worker serves the checked-in `dist/` tree. Pull requests run both simulation suites. Pushes to main run the suites before publishing. CI does not rebuild the Unity player or run the interactive browser test.
