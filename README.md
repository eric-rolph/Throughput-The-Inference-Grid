# Throughput · The Inference Grid

[Play Data Center](https://throughput-the-inference-grid.ericrolph.workers.dev/) · [Encore](https://throughput-the-inference-grid.ericrolph.workers.dev/encore/) · [Orbital Factory](https://throughput-the-inference-grid.ericrolph.workers.dev/factory.html) · [Orbital Shifts](https://throughput-the-inference-grid.ericrolph.workers.dev/orbital/) · [Unity Classic](https://throughput-the-inference-grid.ericrolph.workers.dev/classic/)

Keep a data center running through a product launch, a heat spike, maintenance and outages. A second switch gives you a backup path only if the surviving links and racks can carry the extra load.

## First shift

1. Use Patch to connect SW-01 and GPU-01. You can drag or select the two endpoints. Web requests glow blue and inference jobs glow violet.
2. Inspect a rack or a fiber badge to see its capacity, utilization and queue. Use Trace to follow the most recent request. Switch services on the strip below the hall. Select a hop to inspect it.
3. Budget for the next spike. Compare capacity in requests per second with demand. Add web and AI replicas or upgrade the saturated component. Patch new equipment into the network. UPS and cooling units need no fiber.
4. Build independent paths, then start an outage test. If the network goes down, patch around the fault or restore service and retry. Changes to the network carry into the next work order.

Each service must complete its own share of requests within one second. The five-second rolling window includes late and dropped requests. P95 is the 95th percentile latency of completed requests. Every campaign work order awards a completion star, a latency star for P95 at or below 350 ms and a budget star for keeping the listed reserve. Check the hint for each target. After eight orders, keep the same hall for optional on-call stress tests.

In **Fault hunt**, take over a broken hall with a zero purchasing budget. Three incidents track personal bests in simulation time. Menus and pause stop the clock. On phones, start from Options.

## Encore

Open **Options → Encore** in Data Center, or [play Encore directly](https://throughput-the-inference-grid.ericrolph.workers.dev/encore/). Keep every caption live while rendering at least 17 clips at Neon Arena or 16 at Midnight Festival. Each show lasts eight cues.

Read the setlist to spot power dips. Preview a second fiber link, run the chiller or change the render batch. Pre-cooling leaves more power for the peak. Try **Set rules** and **Run set** to automate the show. Changing a control pauses playback. Select a past cue to rewind and try a different plan.

Select **Throughput** in the top left to return to your saved hall. Encore runs are temporary. Changing shows or reloading starts a fresh run.

## Research and production

Every completed work order pays two research chips. Select a first project on the results screen or press **R** in the hall. The tree shows the prerequisite for each invention. Reaching a branch milestone for the first time earns a bonus chip. **Keep building** lets the hall run at its current load while you experiment. When you are ready, take the next job for a new budget and a harder target. Existing campaign saves receive chips for completed work orders.

| Start with | Then build | What changes |
| --- | --- | --- |
| Recorder | Trainer → Registry | Turn service traffic into datasets, models and releases. Ship releases for 60 credits each or keep two for Edge cloud. |
| Optical spine | Auto patch → Modules | Add ten ports, automatically wire available paths and duplicate switch layouts with their racks, modes and fiber upgrades. |
| Flywheel | Governor → Heat recovery | Store surplus energy, tune rack speed automatically and recover power from cooled racks under load. |

**First production line.** Connect a recorder to the same switch network as a live web rack. Four successful requests make a dataset. Record four datasets to unlock the trainer. For each model, the trainer uses three datasets and four recent inference results, keeping a dataset in reserve. Two models unlock the registry, which packages pairs of models into releases. The colored batches use real capacity on shared links. Production stops when the hall overloads its power feed.

**Edge cloud.** Finish all three branches and spend three chips and two releases. Inspect a cache to deploy AI inference alongside web hits. You can then automate release sales and redesign your failover paths around the new processors. Complete 100 AI requests on caches to make rows E and F available for purchase. All six rows together give you 42 bays.

## Engineering model

- The simulator runs at 20 ticks per second. A request queues at the gateway, each fiber link, each switch and the destination. The route planner estimates delay from the work already queued and the requests still in transit. An outage can drop requests on that path. New requests find surviving paths.
- Inspect the gateway to change how it selects replicas. Choose least estimated delay, round robin or a preferred primary. A cache can serve repeated web requests. Uncached work still needs a web rack.
- Normal, Eco and Boost trade throughput against heat and power. Drain stops new assignments. A rack throttles at 83°C. Cooling covers a square around the installed unit. Exceeding power supply slows every active processor.
- The model uses game-scale workloads, fixed request sizes and simplified power and thermal behavior. It is designed for play.

| Control | Action |
| --- | --- |
| 1–9 | Patch, inspect, install hardware or recycle |
| Right click, Esc | Inspect equipment, cancel the current tool or open Options |
| 0 or Ctrl Z | Undo the last edit within a work order |
| R | Open the research tree, place unlocked equipment or ship releases |
| T, Q, H, P | Trace a request, show queues, heat or power |
| Space, M, ? | Pause, mute or open the guide |

Data Center, Fault hunt and the older games save separately in browser storage. The hosted and offline copies have separate storage. Clearing site data or using a private window can remove progress. See the guides for [Orbital Factory](docs/FACTORY.md) and [Orbital Shifts](docs/ORBITAL.md).

## Run locally

Open `dist/index.html` directly or serve all five games from the repository root.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [the local game](http://127.0.0.1:8080/). Use Node 24 or newer for single-file offline builds. No package install is required.

```sh
# Data Center, Encore and Orbital Factory in one offline file
node tools/pack.mjs Throughput.html
node tools/pack.mjs --factory Throughput-Factory.html
node tools/pack.mjs --orbital Throughput-Orbital.html
```

## Project map

| Path | Purpose |
| --- | --- |
| `dist/encore/` | Concert challenges, scheduling rules, playback and rewind |
| `dist/network/sim.js`, `incident.js` | Network simulation, workloads, service objectives and recovery puzzles |
| `dist/index.html`, `dist/network/` | Data hall, interface, input, saves, rendered equipment and adaptive audio |
| `dist/works/factory.js`, `challenge.js` | Fixed 20 Hz simulation, goals, trade, power and scenario |
| `dist/works/deck.js` | Canvas renderer, projections and moving cargo |
| `dist/factory.html`, `dist/works/play.js`, `ui.css` | Controls, interface and browser saves |
| `dist/works/sound.js` | Synthesized effects and adaptive music |
| `art/`, `dist/works/props/` | Blender generators and transparent renders |
| `dist/orbital/` | Orbital Shifts campaign and daily challenge |
| `unity/`, `dist/classic/` | Unity Classic project and WebGL player |

## Verify

```sh
node --test Tests/encore.test.cjs Tests/network.test.cjs Tests/research.test.cjs Tests/research-journey.test.cjs Tests/automation.test.cjs Tests/pipeline.test.cjs Tests/incident.test.cjs Tests/factory.test.cjs Tests/challenge.test.cjs Tests/orbit.test.cjs
dotnet test Tests/SimTests/Throughput.SimTests.csproj --configuration Release
```

Browser checks require Python Playwright and Google Chrome. They use fresh contexts and visible controls. All accept an optional game path. All except the incident and Encore tests accept a second argument for the screenshot directory. Network, Encore and Factory checks also accept a hosted URL. Factory checks automatically switch to the factory when launched against the combined offline build.

```sh
python Tests/encore_ui.py
python Tests/network_ui.py
python Tests/research_ui.py
python Tests/incident_ui.py
python Tests/factory_ui.py
python Tests/challenge_ui.py
python Tests/expansion_ui.py
python Tests/playthrough.py
```

## Rebuild art and deploy

Use a new background Blender 5.3 process. The factory kit contains a gallery and seven individual scenes. See [art and font credits](art/README.md).

```sh
blender --background --factory-startup --python-exit-code 1 --python art/datacenter.py -- --blend Datacenter.blend
blender --background --factory-startup --python-exit-code 1 --python art/innovation.py -- --blend Innovation.blend
blender --background --factory-startup --python-exit-code 1 --python art/works.py -- --blend Works.blend
blender --background --factory-startup --python-exit-code 1 --python art/hardware.py -- --blend hardware.blend
blender --background --factory-startup --python-exit-code 1 --python art/shuttle.py
```

Classic uses Unity 6000.3 LTS with WebGL Build Support. Its build target is isolated under `dist/classic/`.

```sh
Unity.exe -batchmode -quit -projectPath unity -executeMethod BuildScript.BuildWebGL
```

Pushes to main run the JavaScript and .NET simulation suites before deploying the checked-in `dist/` tree to Cloudflare Workers. Browser checks, Blender renders and Unity builds run separately.
