# Throughput · The Inference Grid

Build a data center in your browser: patch the fiber, sign customers and keep every request on time. A batch render can wait for quiet links. A live caption has less than a second. Both compete for the same AI rack while your production line ships new models.

**[Play Data Center](https://throughput-the-inference-grid.ericrolph.workers.dev/)**

[![Throughput Data Center hall showing gateway, switch, web rack, and AI rack with live traffic and active work order](docs/gameplay.jpg)](https://throughput-the-inference-grid.ericrolph.workers.dev/)

<p>
  <img src="dist/network/props/switch.png" alt="Switch: a stack of network units with colored cables" width="105" />
  <img src="dist/network/props/cpu.png" alt="Web rack: a white cabinet of blue servers" width="105" />
  <img src="dist/network/props/gpu.png" alt="AI rack: a purple cabinet with two fans" width="105" />
  <img src="dist/network/props/cache.png" alt="Cache: a green box of storage drives" width="105" />
  <img src="dist/network/props/cool.png" alt="Cooling unit with two large fans" width="105" />
  <img src="dist/network/props/power.png" alt="UPS: a yellow battery cabinet" width="105" />
</p>

Some of the equipment you place: switch, web rack, AI rack, cache, cooling and backup power.

**[Surge](docs/DATA_CENTER.md#surge)** is a six-wave challenge in Data Center. Select the pulse icon or press `S`. Pick upgrades between waves, time your Overdrive and try the daily traffic mix.

**[Local traffic manager](docs/DATA_CENTER.md#local-traffic-manager)** opens with `L`. Reserve a GPU for live inference, route requests through a web API and test how the hall handles a failed switch.

**[Firewall and CDN](docs/DATA_CENTER.md#firewall-and-cdn)** opens with `E`. Filter public traffic, serve repeat requests upstream and rehearse a shift for a 15% bonus.

**[Operations center](docs/DATA_CENTER.md#operations-center)** opens with `O` after First light. Progress through thirteen levels and sixteen exercises. Balance row power, patch a backup gateway, contain faulty releases, stock spare parts and choose a cooling system. Expand to Frankfurt and Singapore, promote a geographically separate replica and route traffic across three regions. Rehearse incidents before taking them into live contracts.

## Five games

| Game | What you do | Guide |
| --- | --- | --- |
| [Data Center](https://throughput-the-inference-grid.ericrolph.workers.dev/) | Build a network, win contracts, automate the hall | [Player's guide](docs/DATA_CENTER.md) |
| [Encore](https://throughput-the-inference-grid.ericrolph.workers.dev/encore/) | Keep a concert's captions live through a power dip | [Encore](docs/DATA_CENTER.md#encore) |
| [Orbital Factory](https://throughput-the-inference-grid.ericrolph.workers.dev/factory.html) | Build an automated factory in orbit | [Factory guide](docs/FACTORY.md) |
| [Orbital Shifts](https://throughput-the-inference-grid.ericrolph.workers.dev/orbital/) | Run a six-contract campaign or a daily challenge | [Orbital guide](docs/ORBITAL.md) |
| [Unity Classic](https://throughput-the-inference-grid.ericrolph.workers.dev/classic/) | Play the earlier Unity version | |

**Your progress lives in browser storage.** Clearing site data or using a private window can remove it. The hosted and offline copies save separately. Encore runs are temporary.

## Your first shift

1. Use **Patch** to connect SW-01 and GPU-01. Drag, or select the two endpoints. Web requests glow blue and inference jobs glow violet.
2. Finish **First light**. Then choose **Run live contracts**, or carry on with the guided work orders. Both use the same hall, budget and research.
3. Inspect a rack or a fiber badge to see its capacity, use and queue. **Trace** follows the most recent request.
4. Before the next spike, add web and AI replicas or upgrade whatever is full. Patch new equipment into the network. UPS and cooling units need no fiber.
5. Build independent paths, then start an outage test.

Press `?` in the game for help, `Space` to pause and `Ctrl Z` to undo. The [player's guide](docs/DATA_CENTER.md) covers scoring, contracts, automation, research and every control.

The model uses game-scale workloads, fixed request sizes and simplified power and thermal behavior. It is designed for play.

## Run it on your computer

Open `dist/index.html` directly, or serve all five games from the repository root:

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Then open [the local game](http://127.0.0.1:8080/).

To pack a game into one offline file, use Node 24 or newer. There is nothing to install.

```sh
# Data Center, Encore and Orbital Factory in one file
node tools/pack.mjs Throughput.html
node tools/pack.mjs --factory Throughput-Factory.html
node tools/pack.mjs --orbital Throughput-Orbital.html
```

## Development

| What it holds | Path |
| --- | --- |
| Data Center page, interface, saves, equipment and sound | `dist/index.html`, `dist/network/` |
| Network simulation and Fault hunt | `dist/network/sim.js`, `incident.js` |
| Encore | `dist/encore/` |
| Orbital Factory simulation, goals and trade | `dist/works/factory.js`, `challenge.js` |
| Orbital Factory page, drawing, controls and sound | `dist/factory.html`, `dist/works/deck.js`, `play.js`, `sound.js` |
| Orbital Shifts | `dist/orbital/` |
| Unity Classic project and its web build | `unity/`, `dist/classic/` |
| Blender generators, and [how to rebuild the art](art/README.md#rebuild-the-renders) | `art/` |
| Early design documents for the Unity version | [`docs/DESIGN.md`](docs/DESIGN.md), [`docs/DESIGN2.md`](docs/DESIGN2.md) |

### Tests

```sh
node --test "Tests/*.test.cjs"
dotnet test Tests/SimTests/Throughput.SimTests.csproj --configuration Release
```

The browser checks need Python Playwright and Google Chrome. They use fresh contexts and visible controls. Run any of them by name:

```sh
python Tests/network_ui.py
```

| What it checks | File in `Tests/` |
| --- | --- |
| Data Center | `network_ui.py`, `contracts_ui.py`, `research_ui.py`, `incident_ui.py`, `surge_ui.py`, `traffic_ui.py`, `site_ui.py` |
| Encore | `encore_ui.py` |
| Orbital Factory | `factory_ui.py`, `challenge_ui.py`, `expansion_ui.py` |
| Orbital Shifts | `playthrough.py` |

All of them accept a game path. All except the incident and Encore checks accept a second argument, a folder for screenshots. The network, contract, Encore, factory and challenge checks also accept a hosted URL. The factory checks switch to the factory by themselves when you give them the combined offline file.

### Build and deploy

Unity Classic uses Unity 6000.3 LTS with WebGL Build Support. Its build replaces only `dist/classic/`.

```sh
Unity.exe -batchmode -quit -projectPath unity -executeMethod BuildScript.BuildWebGL
```

Pushes to `main` run the JavaScript and .NET simulation tests, then deploy the checked-in `dist/` folder to Cloudflare Workers. Browser checks, Blender renders and Unity builds run separately.

## License and credits

[MIT](LICENSE). Art and font credits are in [art/README.md](art/README.md).
