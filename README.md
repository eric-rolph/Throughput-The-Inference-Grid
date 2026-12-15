# Throughput · The Inference Grid

[Play Orbital Factory](https://throughput-the-inference-grid.ericrolph.workers.dev/) · [Orbital Shifts](https://throughput-the-inference-grid.ericrolph.workers.dev/orbital/) · [Unity Classic](https://throughput-the-inference-grid.ericrolph.workers.dev/classic/)

Build an automated factory in orbit. Route data through processors, find the first machine holding up the line, and decide where the next sector will earn its keep. Your factory runs while you build. Pause whenever you want to plan.

## First shipments

1. Drag a belt across the gap between the green tokens and the orange dock. On a touch screen you can tap the dashed guide.
2. Replace a belt after the top CPU with a GPU to start shipping models. Put another dock on the lower line to keep selling tokens.
3. Select a machine to check inputs, speed, power and upgrades. If a queue forms, open the exports counter at the top to jump to the blockage. The lower report tracks the selected sector.
4. Split a token line with a router. Feed one branch into a GPU and send the other straight to a foundry. Route the GPU's output into that foundry and ship the cores.

| Machine | Input | Output |
| --- | --- | --- |
| Data tap | Cyan seam | Data |
| CPU | 1 data | 1 token |
| GPU | 2 tokens | 1 model |
| Foundry | 1 token and 1 model | 1 core |
| Selling dock | Token, model or core | Credits |

Belts merge from the sides. Drag a straight line across another belt to create a bridge. A full exit backs up its input. Select a router to change its filter or give the straight path priority. A cooler speeds up nearby processors. Reactors supply the whole network, and a power shortfall slows production.

## Build a network

- Complete ten goals and continue into Deep orbit. Six rotating projects test scaling, intersector freight, product diversity on each deck, supply balance, regional throughput and specialized core plants. Targets increase on later cycles.
- Timed orders are optional. Fill them to buy research, including automatic order renewal, freight relays and level III machinery.
- Expand to adjacent sectors on the map. Their bonuses favor different machines. Each new sector adds 96 tiles and four seams. Copy a working line and paste it on a matching seam. After shipping a core, spend credits and chips on local upgrades.
- Run belts across sector boundaries or pair two docks on one freight channel. A blocked receiver stops incoming cargo. Only a selling dock earns revenue. A sector is active if it sold an item in the last 20 simulation seconds. Rates use the same window.
- Open **Troubleshoot** for a separate two-sector repair puzzle. Bring exports to 320 per minute while shipping ten cores and keeping both sectors active. Select the goal for a hint.

Options includes sound, reduced motion, saves and links to the previous editions on the hosted game. The main factory and Troubleshoot each save separately in the current browser. Menus and hidden tabs pause production. Storage can be cleared or unavailable in private browsing and on local files. [Orbital Shifts has its own controls and saves.](docs/ORBITAL.md)

| Control | Action |
| --- | --- |
| 1–9, 0 | Select a building tool, inspect |
| Drag with Belt, Shift | Draw a route, change corner order |
| R, X, Ctrl Z | Rotate, dismantle for a full refund, undo an edit |
| C then drag, V | Copy a rectangle, paste the saved blueprint |
| Inspect and drag, middle drag, wheel, Home | Pan, pan, zoom, fit sector |
| Right click, Esc | Inspect, cancel or open Options |
| F, P | Flow and power overlays |
| G, T, O | Sectors, research, orders |
| Space, M, ? | Pause or resume, toggle sound, open the guide |
| Arrow keys, Enter | Target a tile and act |

## Run locally

Open `dist/index.html` directly or serve all three games from the repository root.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [the local game](http://127.0.0.1:8080/). Use Node 24 or newer for single-file offline builds. No package install is required.

```sh
node tools/pack.mjs Throughput.html
node tools/pack.mjs --orbital Throughput-Orbital.html
```

## Project map

| Path | Purpose |
| --- | --- |
| `dist/works/factory.js`, `challenge.js` | Fixed 20 Hz simulation, goals, trade, power and scenario |
| `dist/works/deck.js` | Canvas renderer, projections and moving cargo |
| `dist/index.html`, `dist/works/play.js`, `ui.css` | Controls, interface and browser saves |
| `dist/works/sound.js` | Synthesized effects and adaptive music |
| `art/`, `dist/works/props/` | Blender generators and transparent renders |
| `dist/orbital/` | Orbital Shifts campaign and daily challenge |
| `unity/`, `dist/classic/` | Unity Classic project and WebGL player |

## Verify

```sh
node --test Tests/factory.test.cjs Tests/challenge.test.cjs Tests/orbit.test.cjs
dotnet test Tests/SimTests/Throughput.SimTests.csproj --configuration Release
```

Browser checks require Python Playwright and Google Chrome. They use fresh contexts and visible controls. Each accepts an optional game path and screenshot directory. The factory and challenge tests also accept a hosted URL.

```sh
python Tests/factory_ui.py
python Tests/challenge_ui.py
python Tests/expansion_ui.py
python Tests/playthrough.py
```

## Rebuild art and deploy

Use a new background Blender 5.3 process. The factory kit contains a gallery and seven individual scenes. See [art and font credits](art/README.md).

```sh
blender --background --factory-startup --python-exit-code 1 --python art/works.py -- --blend Works.blend
blender --background --factory-startup --python-exit-code 1 --python art/hardware.py -- --blend hardware.blend
blender --background --factory-startup --python-exit-code 1 --python art/shuttle.py
```

Classic uses Unity 6000.3 LTS with WebGL Build Support. Its build target is isolated under `dist/classic/`.

```sh
Unity.exe -batchmode -quit -projectPath unity -executeMethod BuildScript.BuildWebGL
```

Pushes to main run the JavaScript and .NET simulation suites before deploying the checked-in `dist/` tree to Cloudflare Workers. Browser checks, Blender renders and Unity builds run separately.
