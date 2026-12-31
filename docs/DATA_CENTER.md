# Data Center

[Play Data Center](https://throughput-the-inference-grid.ericrolph.workers.dev/). New here? Start with [your first shift](../README.md#your-first-shift).

| Looking for | Go to |
| --- | --- |
| Progression, site services and incident response | [Operations center](#operations-center) |
| Firewall rules, CDN capacity and public traffic | [Firewall and CDN](#firewall-and-cdn) |
| Traffic pools, API tiers and private switches | [Local traffic manager](#local-traffic-manager) |
| Daily challenge and six-wave runs | [Surge](#surge) |
| Stars, latency and outage tests | [Work orders](#work-orders) |
| Customers, pay and promotion | [Live contracts](#live-contracts) |
| Rules that run the hall for you | [Automation](#automation) |
| Permanent upgrades | [Projects](#projects) |
| Chips, models and releases | [Research and production](#research-and-production) |
| How requests, heat and power behave | [Engineering model](#engineering-model) |
| Keys | [Controls](#controls) |
| The concert game | [Encore](#encore) |

## Surge

Select the pulse icon in the top bar or press `S`. Classic has a fixed traffic plan. The daily challenge changes the mix and peak timing at midnight UTC. A saved run keeps its original date. Starting another run replaces your current Surge attempt. Your campaign and Fault hunt saves are separate.

- Build while the clock is stopped. The three blocks show web and AI demand per second. Orange marks the peak. Late waves run hotter, so leave room for cooling.
- Start the wave to handle 15 seconds of arrivals, then one second for the last packets. At least 90% of **each** service must finish within one second. You can still pause, build and repair.
- Tap **Overdrive** or press `B` for 60% more link and processing capacity for five seconds, once per wave. Long pulse extends this to nine seconds.
- Pick an upgrade after each successful wave. Credits and equipment carry over. A fuse lets you rebuild and retry a failed wave. Run out of fuses and the next failure ends your run.
- Each clear earns 1,000 points plus one per on-time request. Perfect service adds 500. Saving Overdrive adds another 100. Personal bests stay in your browser.

## Work orders

**Dry run** (`F`) tests a copy of the hall. It simulates the current order for up to 18 seconds, including an outage when the network is ready. Free build tests the next order. In Surge it runs the whole wave without Overdrive. Select a queue in the report to inspect its rack or fiber.

**Move** equipment by dragging with Inspect or choosing Move in the device panel and picking a vacant bay. Connections, upgrades and queued work travel with it. Check cooling coverage after a move. The gateway, failed equipment and Fault hunt layouts stay fixed.

Compare capacity in requests per second with demand. Add replicas or upgrade the saturated component, then patch new equipment into the network. UPS and cooling units need no fiber.

Switch services on the strip below the hall. Select a hop to inspect it.

In guided work orders each service must complete its own share of requests within one second. The five-second rolling window includes late and dropped requests. P95 is the 95th percentile latency of completed requests.

Every campaign work order awards up to three stars:

- one for completion
- one for P95 at or below 350 ms
- one for keeping the listed budget reserve

Check the hint for each target. If the network goes down in an outage test, patch around the fault, or restore service and retry. Changes to the network carry into the next work order. After eight orders, keep the same hall for optional on-call stress tests.

**Fault hunt** gives you a broken hall and a zero purchasing budget. Three incidents track personal bests in simulation time. Menus and pause stop the clock. On phones, start from Options.

## Operations center

Finish **First light**, then choose **Ops** or press **O**. Every work order completed, contract client won and first pass on a new Ops exercise counts toward the first six levels. From level six onward, pass an exercise in the newest tab to open the next one. Either Field service exercise unlocks Impact. Existing saves receive credit for earlier wins. The campaign and live contracts share these unlocks. Surge and Fault hunt keep their own rules.

| Level | Tab | What you can do | Exercise |
| --- | --- | --- | --- |
| 1 | Watch | Read P95 latency, monitor power and throughput, schedule work and review incidents | Maintenance |
| 2 | Storage | Choose local disks, a file server or block storage and select a RAID layout | Drive failure |
| 3 | Network | Configure DNS, BGP, carriers, VLANs and switch roles | Carrier A down |
| 4 | Plant | Choose generation, bus assignments and cooling | Utility loss, Bus A down |
| 5 | Recovery | Assign zones, replicate writes, take snapshots and restore a volume | Zone A down, Volume loss |
| 6 | Capacity | Move equipment between rows, choose branch circuit ratings and seal aisles | Demand surge |
| 7 | Gateway | Patch another uplink, plan a standby and separate management traffic | Gateway outage |
| 8 | Changes | Set rollout size, monitor client error budgets and roll back a release | Faulty release |
| 9 | Repairs | Stage technicians and parts, detect leaks and isolate pipes | Hardware failure, Cooling leak |
| 10 | Impact | Compare water use, energy, cost and carbon emissions | Water restriction |
| 11 | Sites | Lease remote web and AI capacity, choose a traffic share and inspect regional latency | Regional launch |
| 12 | Failover | Select a recovery site, replicate a write log and restore service after regional loss | Virginia blackout |
| 13 | Global | Compare fixed, nearest and adaptive global load balancing | Global premiere |

### First maintenance window

1. After First light, take the next work order and pause. Add a web rack and patch it to SW-01.
2. Open **Ops → Watch**. Select WEB-01 as the equipment to take offline. Choose **Run exercise**.
3. Check the web and inference scores. A passing design earns one research chip on its first pass and opens Storage. If traffic drops, check the second web rack's fiber, power and LTM pool.
4. Add a UPS for the extra equipment. Try **Storage → NAS → RAID 1** and run the drive failure exercise. Compare with RAID 0.

Each exercise runs a cold copy of the real floor at four web and two inference requests per second. The copy warms up for three seconds, then runs a six-second outage. Start with healthy service. Keep at least 90% of each service on time through the outage, with at most half a second of inadequate power. The volume loss exercise also requires a completed restore. Exercises run automatically, so use automatic restore for this one.

### From a hall to a resilient site

- **Capacity.** Upgrade the first fiber and switch to handle 12 requests per second. Check web and AI capacity separately. Select a circuit, then select a rack and an empty bay to redistribute load. Each overloaded row slows down in proportion to its available power. Open aisles get hotter above 7 kW. Sealed aisles prevent recirculation. To pass, stay within every branch rating and serve the doubled demand on time.
- **Gateway.** Connect the gateway to a second switch. Give that switch a path to each service. The first uplink goes down for six seconds. With hot standby the backup takes over in 150 ms. Cold standby takes 1.6 seconds. An out-of-band management network allows early manual promotion in a live contract.
- **Changes.** A canary exposes one in ten requests reaching the origin for two seconds. After that, the faulty build affects every origin request. Automatic rollback starts on the first failure. Separate management cuts recovery from 1.2 seconds to 200 ms. Check how many misses each client can still afford. Batch clients can retry work.
- **Repairs.** The busiest rack fails. Service must recover and the repair must finish within two seconds. Add the crew and parts times together. In the leak exercise the busiest row loses power after 250 ms unless isolated first. Try an automatic valve, or build enough redundancy to serve customers from another row while a crew responds.
- **Impact.** Wet cooling saves electricity while water is available. Hybrid cooling switches to a slower dry mode during restrictions. Dry cooling uses no water but adds heat and electrical load. Compare the modeled liters per IT kWh, grams of CO₂ equivalent per facility kWh and projected totals before committing.

Advanced exercises score all requests that entered during the incident, including work still in the queue at the end. Requests have one second to finish. In a live demand surge, the extra 4 web and 2 AI requests per second must meet the same 90% target in addition to the signed clients' own requirements.

### Expand to multiple data centers

Pass **Water restriction** in Impact. The Sites tab opens even if you passed it in an earlier save. Virginia represents the physical floor you built. Frankfurt and Singapore are leased pools with independent web and AI queues. Their electricity and leases appear in the contract bill. Their power comes from their own grids. Local work orders and earlier exercises still use the physical floor.

| Pool | Web/s | AI/s | Power | Lease per shift |
| --- | ---: | ---: | ---: | ---: |
| S | 3 | 1 | 4 kW | 10 cr |
| M | 6 | 3 | 8 kW | 20 cr |
| L | 12 | 6 | 15 kW | 34 cr |

1. **Sites.** Try an S pool in Frankfurt, then an M. Compare the on-time counts. The launch sends 36 new requests to the first leased site, preferring Frankfurt. At least 90% must finish there within a second. The remote share setting divides ordinary traffic equally between leased sites.
2. **Failover.** Each completed origin request advances a simulated regional write log, separate from local storage snapshots. Async copies entries one second later. Sync waits for a remote acknowledgment. Compare lost writes and recovery time when Virginia goes offline. A pass requires zero lost writes and promotion within 500 ms. Choose the 200 ms automatic option for exercises. In a live shift you can pause on the incident and promote manually. With two remote sites you can choose the recovery partner. Virginia catches up when the six-second window ends.
3. **Global.** Lease both remote sites. Simulated round trips take 100 ms from Virginia to Frankfurt, 250 ms from Virginia to Singapore and 150 ms between Frankfurt and Singapore. Fixed routing follows your remote share. Nearest chooses the shortest network trip. Adaptive considers queue delays too. Both dynamic policies can route to either surviving site after a promotion.
4. **Global premiere.** Both remote markets add 36 requests each. Serve at least 90% of each group in its own region within 450 ms. Try a larger Singapore pool if synchronous acknowledgments leave little time for queueing. Review the regional map after the exercise and open Contracts to rehearse a full shift.

Ordinary signed traffic follows a 60/20/20 Virginia, Frankfurt and Singapore mix. CDN hits and requests stopped at the firewall never enter a regional origin queue. The map shows on-time requests out of routed requests and mean latency for on-time responses. Receipts also list cross-region trips. The geography, timings, power draws and prices are game assumptions.

### Book an incident

In **Watch**, select an incident and one of eight six-second cues for your next contract. Pick **Pause** if you want time to respond. The planned outage can overlap a customer's own event. Site settings lock while the shift runs. Rehearse before signing. The forecast assumes no manual intervention.

During a live incident, open **Ops** to transfer a standby generator, switch carriers, restore a snapshot, promote a standby gateway, roll back a build or isolate a leak. Resume the shift to let timed responses finish. The incident log records the response. Rewind restores the site state along with the rest of the hall. Choose **No outage** between shifts to stop scheduling the incident.

Changing a site setting activates metered pricing. The estimate includes equipment leases and an energy charge of 0.75 credits per average facility kW over the shift, or 0.92 with low-carbon power. Wet and hybrid cooling also incur a water charge. Resource totals cover 50 simulated seconds. These rates, timings and equipment limits are gameplay assumptions. Settlement rounds up and caps the charge at base earnings plus the incident premium. Win all signed clients and meet the scheduled incident target to earn **30% extra base pay** before costs. This stacks with the public traffic and multi-client bonuses. Check the receipt for actual cost, PUE, peak I/O queue, transit drops, lost writes and restore time.

Campaign builds and exercises have no operating bill. **Release site services** returns site settings and assignments to defaults and ends metering. Undo restores the design. LTM, firewall and CDN settings are separate.

### Storage and recovery

NAS offers 40 raw I/O operations per second (IOPS) and a 50 ms file-service delay. SAN offers 120 raw IOPS and consumes more power. RAID 0 stripes at full speed, RAID 1 mirrors at 80% and RAID 5 uses parity at 65%. A drive failure stops a striped array. Protected arrays keep 55% of their configured throughput during the fault.

Once compute finishes, a web request uses one operation, inference two and a render four. Cache hits skip the array. The shared queue can hold 48 jobs. Use **Trace** to see storage time alongside the fiber, switch and rack waits. A slow array can miss a customer deadline even with idle CPUs.

- Give zone B a working path through its own switches and racks to the common gateway. Place at least one active device in zone A for the exercise. The primary volume lives in A.
- Asynchronous replication copies the write count once a second. Synchronous replication adds one I/O and 50 ms per job. A zone outage can lose writes that have yet to reach B.
- Deletion affects both live copies. Take an independent snapshot or schedule one every 5 or 15 seconds. Restore takes 0.5 seconds. Requests waiting for a pending restore keep their original deadlines. Without recovery by the end of the incident, the simulated volume is rebuilt empty.

The volume models application writes as a version counter. A rollback affects the simulated dataset. Your saved hall, credits and research remain intact.

### Network and facilities

- A dual-carrier lease provides two 24-request/s circuits. Four simulated client networks cache their DNS answers for 2 or 8 seconds. When A fails, each resolver moves to B on its next lookup. BGP reconverges in 200 ms. **BGP split** distributes work across both paths while healthy.
- Trunks pass both service VLANs. VLAN 10 carries web and API entry traffic. VLAN 20 carries inference, renders and internal production. Leaves connect servers and spines connect leaves or the gateway. Same-role links between two leaves or two spines cannot carry requests. Flat switches keep the original forwarding rules. Auto patch leaves managed switches and attached racks alone.
- A 32 kW generator starts in one second on standby, or immediately when already running. Use charged flywheels to cover startup. Split distribution lets you assign devices to bus A or B. Dual feeds automatically transfer to the other bus. The common gateway and utility infrastructure sit outside these rack assignments.
- Liquid cooling adds 2 kW of pumping load and lowers compute temperature targets by 24°C. PUE divides total modeled facility power by IT power. The estimate includes cooling, generator and distribution overhead plus modeled losses of 18% of IT power on air or 6% on liquid. Small halls can spend more on pumps than they save.

These are game-scale service, fault and cost models. Carrier routing and switching use simplified forwarding rules, and the storage and electrical models use aggregate capacities.



## Local traffic manager

Open **LTM** in the hall or press **L**. Each virtual service on GW-01 has its own pool. The default policy follows the gateway's load balancer. Select **Least delay**, **Round robin** or **Primary** to override it for just one service. Changes apply to new requests. Undo reverses an edit, and **Reset LTM** restores shared switches, direct inference and default pools. Fault hunt keeps its original routing puzzles.

**Active** workers share traffic. **Standby** workers take over when no active worker is reachable, powered on and accepting work. A busy but reachable worker stays active. **Out** excludes the worker from this service only. To reserve a GPU for inference, set it to Out under Render. Keep a second GPU in the render pool. Web caches serve repeat requests only.

The diagram shows a proposed path, using an uncached request for Web. Orange marks the devices and links after the gateway that would leave the service without a route if they failed. Select a hop to inspect it. A surviving path may still be too slow. Use Dry run or a contract rehearsal to check performance.

### Build a private inference service

1. After First light, pause the hall. Leave GW-01, SW-01 and WEB-01 connected. Inspect the SW-01 to GPU-01 link and recycle it.
2. Install a second switch. Patch it to WEB-01 and GPU-01. The web rack now has one connection on each side.
3. Open **LTM → Fabric** and set SW-02 to **Private**. In **Inference**, choose **Via web API**. Verify that the path goes through WEB-01 to reach the private switch and GPU-01.
4. Check **Trials → Private inference**. Every inference request now uses a web rack and an AI worker, plus the intervening switches and fiber. Upgrade the front end before taking a larger job.

Shared switches accept direct and internal requests. Private switches carry internal traffic only. Keep a separate shared path for render jobs. Auto patch leaves private switches and their attached racks alone. A switch setting describes simulated traffic separation in this game.

### Architecture trials

After First light, test a copy of the campaign hall between shifts. Each case starts with empty queues. Standard trials use four web and two inference requests per second. After three seconds of warmup, each service needs at least 97% on time across the final five seconds, with sufficient power. A first pass earns one research chip per trial.

- **Public launch** tests ten web and two inference requests per second alongside six unwanted requests. See [Firewall and CDN](#firewall-and-cdn).
- **Hot standby** checks a baseline and then takes the active AI worker offline. Keep one active worker and a reachable standby.
- **Private inference** requires a web API, a private switch on the inference route and no direct route to an online AI worker.
- **Switch redundancy** tests the healthy hall and each online switch outage separately. The test stops at the first failure.

## Firewall and CDN

Press **E** or select **LTM → Edge**. The gateway applies firewall policy first. The content delivery network (CDN) can then answer repeat web requests before they enter your hall. The LTM distributes the remaining work to your racks. Existing halls start with open services, standard traffic and the CDN off.

### Choose a firewall rule

| Rule | What reaches the CDN and hall | When to use it |
| --- | --- | --- |
| Open | All requests for the service | Standard traffic, or a service that needs no filtering |
| Inspect | Customer requests within the shared inspection limit | Public Web and Inference |
| Deny | Nothing for this service, including repeat hits | Close an unused service |

Inspection draws 1 kW total. Every inspected request uses the shared firewall budget, including unwanted traffic. The limit follows GW-01's capacity. At full power it starts at 20 requests per second. A one-second reserve absorbs short bursts. Excess requests drop. Check the counters in Edge and upgrade the gateway before accepting a larger workload.

**Public** unlocks after First light. Choose it before a shift. Four unwanted web requests and two unwanted inference requests arrive each second. Unfiltered traffic competes for capacity and generates heat. Only customers count toward service targets and training data. Win all signed clients, include Web or Inference and block at least 95% of unwanted requests to earn **15% extra base pay**. Rehearsal and settlement show the extra credits separately. A shift locks the traffic mix but you can still change the rules.

### Decide where to cache

- A **local cache** uses a bay and power. It handles repeats after they cross your uplink. Recorders can sample replies inside the hall.
- The **CDN** reserves 6 hits per second for 90 credits or 16 for 220. Change plans or switch it off to recover the previous cost. The first on-time repeat from the hall primes the cache for 12 seconds. Hits take 50 ms and bypass the hall. New content, expired entries and overflow use the normal web pool. Inference and renders always need workers.
- **Purge** clears the cached copy and cancels pending fills. New orders, waves and shifts start cold. A warm cache can briefly serve repeats during an outage. It cannot restore the origin or earn credit for a physical uplink, rack or dataset.

### Run a public launch

After First light, set Web and Inference to **Inspect** and select the 90-credit CDN. Try **LTM → Trials → Public launch**. The test exposes a copy of your hall to public traffic, even if you keep Standard selected. It checks all 48 unwanted requests and requires at least 32 CDN hits. Then try a live contract with Public enabled. Compare the rehearsal with Standard before you commit.

### Check the whole design

| Operational question | Where to check |
| --- | --- |
| Can customers reach the service? | Check Edge denials, LTM pool membership and the request trace. |
| Can a component fail safely? | Look for orange hops, then test switch loss and worker failover in Trials. |
| Is the origin still fast when the cache expires? | Purge during a work order and watch gateway queues and P95 latency. |
| Can the plant carry a peak? | Compare Load, Heat and Power. Check the contract timeline for power dips and cooling failures. |
| Are releases falling behind? | Check recorder inputs, shared links and the render schedule. Offloading web traffic can reduce training samples. |
| Will the shift pay for the build? | Rehearse the signed mix, review automatic purchases and compare payout with net build cost. |



## Live contracts

Open **Live contracts** or press `C` after the first work order. **Build first** keeps the current order on hold and lets you use the hall for production. Return to **Work orders** between shifts. Changing modes clears service queues and resets an unfinished order's stability timer. The buildings, production line and research stay with you.

### Book a shift

Choose up to three clients. Each offer lists its price and target.

| Client | Needs | Deadline |
| --- | --- | --- |
| Web traffic, blue | A web rack | Every request has one |
| Inference, violet | An AI rack, or a cache with an edge model | Every request has one |
| Renders, amber | An AI rack | Can wait in a backlog until the end |

**Rehearse** runs a copy of your actual network, current heat, energy, factory jobs and automation. It forecasts payment, spending and bottlenecks without touching the live save. After edits, rehearse again.

### Play a shift

A shift has eight six-second cues, then two seconds to finish jobs already in flight. Watch for grid limits, ambient heat, surges and equipment outages.

- **Prioritize a client.** Tap it in the hall. Tap again to restore deadline priority. The arrow marks the current priority.
- **Schedule renders by cue.** **Auto** uses spare capacity, **Hold** saves work, **Steady** follows arrivals and **Burst** tries to catch up. Protecting live traffic can hold renders during a queue spike or brownout.
- **Pause and rewind.** **Live controls** pauses the simulation. Rewind restores equipment, funds, research and traffic together, then pauses for repairs.

The active shift saves on reload, but only cues recorded since loading are available to rewind. A settled shift cannot be replayed for another payout.

### Pay and promotion

- Each successful client pays independently and grants one chip.
- Win the whole booking for a 10% bonus with two clients, or 20% and an extra chip with three.
- Win 5 and 12 contracts to make rows E and F available for purchase. The Edge cloud route still works.

A perfect booking advances the highest unlocked tier:

| Tier | What promotion also needs |
| --- | --- |
| 3 and up | Win two or more clients together |
| 5 to 12 | A test of the working floor, such as balanced uplinks, model production, temperature, average net power, edge inference or traffic spread across rows |
| 8 and up | Win all three clients |
| 13 | Rotating, harder engineering targets |

Missing a promotion target leaves your client payments intact. Pick a lower tier for full-pay practice.

## Automation

**Automation** controls queue priority, factory backpressure, rack clocks, cooling, new connections and automatic booking. The simulation pauses in menus and hidden tabs.

Auto-booking repeats your selected workload types on new offers until a client or engineering target fails.

**Buy capacity** is off by default. If enabled, it can buy upgrades, backup power, cooling and copies of a saved pod. It respects your reserve and spends at most 1,000 credits per shift, with five seconds between purchases. Automated purchases use the hall's normal inventory and undo system.

Changing clocks and putting chillers on standby lasts only for the current shift.

## Projects

**Projects** lets you invest contract income and research chips permanently.

| Project | What it does |
| --- | --- |
| Optical backbone | Adds gateway ports and faster spine links |
| Liquid cooling | Lets cooled racks run at full speed in Eco |
| Pod provisioning | Unlocks an optional 3,000-credit automation limit, and lets the controller open a row when needed for a copied pod |
| Model foundry | Doubles production speed on cooled machines |

## Research and production

Every completed work order pays two research chips. Select a first project on the results screen or press `R` in the hall. The tree shows the prerequisite for each invention. Reaching a branch milestone for the first time earns a bonus chip. Existing campaign saves receive chips for completed work orders.

**Keep building** lets the hall run at its current load while you experiment. When you are ready, take the next job for a new budget and a harder target.

| Start with | Then build | What changes |
| --- | --- | --- |
| Recorder | Trainer → Registry | Turn service traffic into datasets, models and releases. Ship releases for 60 credits each or keep two for Edge cloud. |
| Optical spine | Auto patch → Modules | Add ten ports, automatically wire available paths and duplicate switch layouts with their racks, modes and fiber upgrades. |
| Flywheel | Governor → Heat recovery | Store surplus energy, tune rack speed automatically and recover power from cooled racks under load. |

### First production line

1. Connect a recorder to the same switch network as a live web rack. Four successful requests make a dataset.
2. Record four datasets to unlock the trainer. Each model uses three datasets and four recent inference results, and the trainer keeps one dataset in reserve.
3. Two models unlock the registry, which packages pairs of models into releases.

The colored batches use real capacity on shared links. Production stops when the hall overloads its power feed.

### Edge cloud

Finish all three branches and spend three chips and two releases. Inspect a cache to deploy AI inference alongside web hits. You can then automate release sales and redesign your failover paths around the new processors.

Complete 100 AI requests on caches to make rows E and F available for purchase. All six rows together give you 42 bays.

## Engineering model

- **Requests.** The simulator runs at 20 ticks per second. A request that reaches the hall queues at the gateway, each fiber link, each switch and the destination. The route planner estimates delay from the work already queued and the requests still in transit.
- **Outages.** An outage can drop requests on its path. New requests find surviving paths.
- **Replicas.** Inspect the gateway to change how it selects them: least estimated delay, round robin or a preferred primary.
- **Caches.** A cache can serve repeated web requests. Uncached work still needs a web rack.
- **Modes.** Normal, Eco and Boost trade throughput against heat and power. Drain stops new assignments.
- **Heat.** A rack throttles at 83°C. Cooling covers a square around the installed unit.
- **Power.** Exceeding the supply slows every active processor.

The model uses game-scale workloads, fixed request sizes and simplified power and thermal behavior. It is designed for play.

## Controls

| Action | Control |
| --- | --- |
| Patch, inspect, install hardware or recycle | 1–9 |
| Inspect equipment, cancel the current tool or open Options | Right click, Esc |
| Undo the last edit within a work order | 0 or Ctrl Z |
| Choose contracts, rehearse a shift, set automation, invest or rewind | C |
| Open the research tree, place unlocked equipment or ship releases | R |
| Local traffic manager | L |
| Firewall and CDN | E |
| Operations center after First light | O |
| Surge menu, Overdrive, Dry run | S, B, F |
| Trace a request, show queues, heat or power | T, Q, H, P |
| Pause, mute or open the guide | Space, M, ? |

Data Center, Fault hunt and the older games save separately in browser storage. The hosted and offline copies have separate storage. Clearing site data or using a private window can remove progress.

## Encore

Open **Options → Encore** in Data Center, or [play Encore directly](https://throughput-the-inference-grid.ericrolph.workers.dev/encore/). Keep every caption live while rendering at least 17 clips at Neon Arena or 16 at Midnight Festival. Each show lasts eight cues.

- Read the setlist to spot power dips. Preview a second fiber link, run the chiller or change the render batch. Pre-cooling leaves more power for the peak.
- Try **Set rules** and **Run set** to automate the show. Changing a control pauses playback.
- Select a past cue to rewind and try a different plan.

Select **Throughput** in the top left to return to your saved hall. Encore runs are temporary. Changing shows or reloading starts a fresh run.
