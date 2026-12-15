# Throughput · The Inference Grid

[Play Data Center](https://throughput-the-inference-grid.ericrolph.workers.dev/) · [Encore](https://throughput-the-inference-grid.ericrolph.workers.dev/encore/) · [Orbital Factory](https://throughput-the-inference-grid.ericrolph.workers.dev/factory.html) · [Orbital Shifts](https://throughput-the-inference-grid.ericrolph.workers.dev/orbital/) · [Unity Classic](https://throughput-the-inference-grid.ericrolph.workers.dev/classic/)

Build a data center, sign customers and automate the hall. A batch render can wait for quiet links. A live caption has less than a second. Both compete for the same AI rack while your production line ships new models.

## First shift

1. Use Patch to connect SW-01 and GPU-01. You can drag or select the two endpoints. Web requests glow blue and inference jobs glow violet.
2. Finish **First light**, then choose **Run live contracts** or continue with the guided work orders. Both use your existing hall, budget and research.
3. Inspect a rack or a fiber badge to see its capacity, utilization and queue. Use Trace to follow the most recent request. Switch services on the strip below the hall. Select a hop to inspect it.
4. Budget for the next spike. Compare capacity in requests per second with demand. Add web and AI replicas or upgrade the saturated component. Patch new equipment into the network. UPS and cooling units need no fiber.
5. Build independent paths, then start an outage test. If the network goes down, patch around the fault or restore service and retry. Changes to the network carry into the next work order.

In guided work orders each service must complete its own share of requests within one second. The five-second rolling window includes late and dropped requests. P95 is the 95th percentile latency of completed requests. Every campaign work order awards a completion star, a latency star for P95 at or below 350 ms and a budget star for keeping the listed reserve. Check the hint for each target. After eight orders, keep the same hall for optional on-call stress tests.

In **Fault hunt**, take over a broken hall with a zero purchasing budget. Three incidents track personal bests in simulation time. Menus and pause stop the clock. On phones, start from Options.

## Live contracts

Open **Live contracts** or press **C** after the first work order. **Build first** keeps the current order on hold and lets you use the hall for production. Return to **Work orders** between shifts. Changing modes clears service queues and resets an unfinished order’s stability timer. The buildings, production line and research stay with you.

- Choose up to three clients. Blue web traffic needs a web rack, violet inference uses an AI rack or a cache with an edge model, and amber renders need an AI rack. Each offer lists its price and target. Web and inference have per-request deadlines. Renders can wait in a backlog until the end.
- **Rehearse** runs a copy of your actual network, current heat, energy, factory jobs and automation. It forecasts payment, spending and bottlenecks without touching the live save. After edits, rehearse again.
- Play eight six-second cues followed by two seconds to finish jobs already in flight. Watch for grid limits, ambient heat, surges and equipment outages. Tap a client in the hall to prioritize it, or tap again to restore deadline priority. The arrow marks the current priority.
- Set the render schedule by cue. **Auto** uses spare capacity, **Hold** saves work, **Steady** follows arrivals and **Burst** tries to catch up. Protecting live traffic can hold renders during a queue spike or brownout.
- **Live controls** pauses the simulation. Rewind restores equipment, funds, research and traffic together, then pauses for repairs. The active shift saves on reload. Only cues recorded since loading are available to rewind. A settled shift cannot be replayed for another payout.
- Each successful client pays independently and grants one chip. Win the whole booking for a 10% bonus with two clients or 20% and an extra chip with three. Win 5 and 12 contracts to make rows E and F available for purchase. The Edge cloud route still works.

A perfect booking advances the highest unlocked tier. From tier 3, win two or more clients together. From tier 8, win all three. Tiers 5 through 12 also test the working floor, including balanced uplinks, model production, temperature, average net power, edge inference and traffic spread across rows. Missing a promotion target leaves your client payments intact. Tier 13 rotates harder engineering targets. Pick a lower tier for full-pay practice.

### Automation and investment

**Automation** controls queue priority, factory backpressure, rack clocks, cooling, new connections and automatic booking. Auto-booking repeats your selected workload types on new offers until a client or engineering target fails. The simulation pauses in menus and hidden tabs.

**Buy capacity** is off by default. If enabled, it can buy upgrades, backup power, cooling and copies of a saved pod. It respects your reserve and spends at most 1,000 credits per shift, with five seconds between purchases. Automated purchases use the hall’s normal inventory and undo system. Changing clocks and putting chillers on standby lasts only for the current shift.

**Projects** lets you invest contract income and research chips permanently. Optical backbone unlocks more gateway ports and faster spine links. Liquid cooling lets cooled racks run at full speed in Eco. Pod provisioning unlocks an optional 3,000-credit automation limit and lets the controller open a row when needed for a copied pod. Model foundry doubles production speed on cooled machines.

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
| C | Choose contracts, rehearse a shift, set automation, invest or rewind |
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
node --test Tests/contracts.test.cjs Tests/offers.test.cjs Tests/ops.test.cjs Tests/forecast.test.cjs Tests/career-journey.test.cjs Tests/encore.test.cjs Tests/network.test.cjs Tests/research.test.cjs Tests/research-journey.test.cjs Tests/automation.test.cjs Tests/pipeline.test.cjs Tests/incident.test.cjs Tests/factory.test.cjs Tests/challenge.test.cjs Tests/orbit.test.cjs
dotnet test Tests/SimTests/Throughput.SimTests.csproj --configuration Release
```

Browser checks require Python Playwright and Google Chrome. They use fresh contexts and visible controls. All accept an optional game path. All except the incident and Encore tests accept a second argument for the screenshot directory. Network, contract, Encore and Factory checks also accept a hosted URL. Factory checks automatically switch to the factory when launched against the combined offline build.

```sh
python Tests/contracts_ui.py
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
