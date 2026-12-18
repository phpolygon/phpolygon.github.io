# World Motion

Building blocks for a world that moves and changes: gates, vehicles that wait for what is in the way, cranes, stacks of cargo, animals, signs that show progress, and scene parts that switch when the game says so. Each is a component with a system; none knows a game, and all content is data on components or closures the game passes in. They are headless and tested without a GPU.

## Roller Shutters and Portcullises

A roller shutter (v0.152) is a curtain that rolls up into a drum above an opening. A portcullis (v0.161) is the same state machine with a rigid leaf of bars that slides up. Both are the `RollerShutter` component driven by `RollerShutterSystem`; `RollerShutter::$leaf` is `RollerShutterLeaf::Slats` or `Portcullis`.

```php
use PHPolygon\Prefab\Door\DoorBuilder;
use PHPolygon\Prefab\Door\DoorMaterials;
use PHPolygon\System\RollerShutterSystem;

DoorBuilder::rollerShutter(width: 4.0, height: 4.0, openSpeed: 1.2, closeSpeed: 0.8, approachRadius: 3.0)
    ->withPrefix('Dock_A')->withFrame(0.1, 0.16)
    ->configure(fn (RollerShutter $s) => $s->closeDelay = 3.0)        // every other property
    ->buildAt($builder, $opening, new DoorMaterials(panel: 'slats', frame: 'casing'));

DoorBuilder::portcullis(width: 3.0, height: 3.5, thickness: 0.1, openSpeed: 0.8, approachRadius: 2.5)
    ->withPrefix('Keep')
    ->configure(function (RollerShutter $g): void { $g->barSpacing = 0.22; $g->hideWhenOpen = true; })
    ->buildAt($builder, $opening, new DoorMaterials(panel: 'iron', frame: 'stone'));

$world->addSystem(new RollerShutterSystem($engine->events, $opensFor, $blocksFor));   // before Physics3DSystem
```

Each gate is two entities and two draws: `<prefix>_Shutter` (the curtain with its collider) and `<prefix>_ShutterHousing` (drum and rails; no collider, the surrounding wall has that). Gates turn about Y only.

**Triggers** are separate flags and can be combined; with all off the gate stays shut:

| Trigger | Property | Default |
|---|---|---|
| Approach | `$proximity`, `$approachRadius`, `$sides` (`Both`, `Front`, `Back`), `$openForCharacters`, `$openForGroups` | on |
| Button or use action | `$manual`, then `press()` from the game's own interaction | off |
| Signal or reason | `$command`, `hold('reason')` / `release('reason')`, or the `Signals` channel named by `$holdChannel` | on |

`lock()` and `unlock()` override all of them. Timing: `$openDelay`, `$closeDelay` (default 1.5 s), `$autoClose` (off = stays open until `close()`), `$openSpeed`, `$closeSpeed`, `$restOpen`.

**Something in the way:** `$obstruction` chooses what happens when a body is under a closing gate.

| `RollerShutterObstruction` | Behaviour |
|---|---|
| `Reverse` (default) | The gate goes up again |
| `Stop` | The gate holds its place (state `Blocked`) |
| `Crush` | The gate keeps closing: a `RollerShutterCrushed(gateId, bodyId, damage)` event, plus `$crushDamage` through `DamageSystem` when the body has `Health` |

Which bodies count is set by `$blockForCharacters`, `$blockForRigidBodies`, `GateActivator::$blocks` and the system's `$blocksFor` closure. The defaults lock nobody in: gates open from both sides and never close onto a body. A game that wants a trap sets `$openForCharacters = false` or `$proximity = false`.

The curtain is never scaled: it draws `ceil(height / slatHeight)` slats from a mesh shared between equal gates (`RollerShutterMesh`), and a portcullis uses the same mesh at every height. Settings and lift are saved with the component; holds and delays are run-time state.

## Route Followers and Transports

`RouteFollower` and `RouteFollowerSystem` (v0.154) drive an entity along a route and make it wait for whatever is in the way. `TransportRun` adds a load - drive - unload - return cycle with cargo.

```php
use PHPolygon\Component\RouteFollower;
use PHPolygon\Component\TransportRun;
use PHPolygon\System\RouteFollowerSystem;
use PHPolygon\Transport\RouteEnd;
use PHPolygon\Transport\TransportEquipment;
use PHPolygon\Transport\TransportTier;

$world->addSystem(new RouteFollowerSystem($engine->events, $blocksFor, $commandList));  // before SignalMotionSystem, RollerShutterSystem and Physics3DSystem

$follower = new RouteFollower($points, speed: 2.0, end: RouteEnd::PingPong, acceleration: 1.0, width: 1.2, length: 2.4, height: 2.0);
$follower->addStop($follower->path()->length(), 4.0);          // distance along the route, dwell in seconds

$carrier->attach($run = new TransportRun(
    manual:  new TransportEquipment(capacity: 1, loadSeconds: 3.0, unloadSeconds: 3.0, speed: 1.0),
    machine: new TransportEquipment(capacity: 6, loadSeconds: 1.0, unloadSeconds: 1.0, speed: 3.0, acceleration: 1.5),
    tier: TransportTier::Manual,
    totalItems: 40,                                            // null = endless
));
$run->setSlots($sourceSlots, $carrierSlots, $destinationSlots);
$run->useTier(TransportTier::Machine);                         // takes over when the trip is over
```

- **One state:** the place is a function of `RouteFollower::$clock`, so a saved game resumes exactly. Saved are the clock, the restart ramp and the run's tier and counters.
- **What is in the way:** characters, `GateActivator` bodies, `RouteObstacle`, other followers, dynamic box rigid bodies and shutter curtains stop the follower; it is never pushed into them. `$avoidAgents` (figures moved by a `NavMeshAgent`) and `$avoidStatic` (every non-trigger box collider) are opt-in per follower, because a route that used to run through them would otherwise stop. `$blocksFor(bodyId, followerId, world)` narrows what counts.
- **Gates:** a shutter in reach is held open until the follower has left its clearance (`$holdGates = false` ignores gates).
- **Crew:** `addCrew($entityId)` names whoever pulls, pushes or rides the carrier; the follower does not wait for them.
- **Far followers** (beyond `maxDistance` from the camera, or in the far activity tier) take the same steps but hide their meshes (`$hideWhenFar`).
- **Slopes and corners:** `$followSlope` pitches the entity along ramps; `$maxYawRate` eases the heading at corners.
- **Laps:** `RouteEnd::Loop` counts `$laps`, dispatches `RouteLapCompleted` and accepts `queueRoute($points, $stops)` to swap the route at the next wrap. Events: `RouteBlocked`, `RouteCleared`, `RouteStopReached`, `RouteStopLeft` (v0.168), `TransportDelivered`.
- **Cargo order** (`CargoOrder`): `Stack` (default; last loaded, first unloaded, so nothing floats) or `Queue`.
- **Limits:** followers are one-way traffic; two meeting head-on both wait forever.

### Figures on carriers and hauler jobs

`HaulLink` and `HaulLinkSystem` put a humanoid at a carrier's handles (push, pull, or one end of a stretcher) and join it to the crew; see [Humanoid Figures](/guide/characters#hauling-push-pull-and-carry). `HaulerBrain`, `HaulerJob` and `HaulerBrainSystem` (v0.162) add the generic work cycle on top: the `pick` closure names the job of each round, a rest stop steps the figure aside and lets it look around, and two haulers whose rests overlap can meet for a conversation. What a stop does to the world stays the game's.

## Overhead Cranes

`Crane` and `CraneSystem` (v0.168): a gantry, portal or dockside crane made of the game's own nested entities (bridge, trolley, hook, optional rope and load). Mark them with `CranePart('bridge' | 'trolley' | 'hook' | 'rope' | 'load')`. `request($from, $to, $tag)` queues a job in the crane's space; `CraneCycle` flies it (up to a safe height, travel, down, grip, up, travel, down, release, up, every segment eased). `CraneLifted` and `CraneDelivered` tell the game when to take a load from a stack or put it down. Register `CraneSystem` before `Transform3DSystem`. Jobs are run-time state.

## Stacks of Equal Things

`SlotStack` and `SlotStackSystem` (v0.167) draw containers, pallets or crates: `columns` x `rows` x `levels` slots of size `slot`, filled level by level from the bottom up to `count`. `push()` and `pop()` return the slot index that a crane delivers to or takes from; `slotPosition($i)` is its local centre. Materials are picked per slot from `seed`. One static instanced batch per material, rebuilt only when the stack or its place changes. There are no colliders: the game adds what blocks. Register `SlotStackSystem($commandList)` before `Renderer3DSystem`.

## Grazing Herds

`Grazer` and `HerdSystem` (v0.167): animals that graze, walk to another spot and graze again. `herd` groups animals; `radius` and `home` define the pasture; `grazeMin`, `grazeMax`, `speed`, `spacing`, `cohesion`, `fleeRadius` and `fleeSpeed` tune it. The animal turns before it walks, a walk ends rather than entering a keep-out zone or another animal's space, and a threat inside `fleeRadius` sends it away within its pasture. `HerdSystem($keepOut, $threats, $ground)` takes the keep-out zones, a closure that lists threat positions and a ground height closure. Deterministic from the seed; pairwise per herd, so meant for tens of animals. There is no obstacle routing.

## Staged Scenes

`StagedPart`, `StagedMover`, `StagedSignal`, `StagedDemonstration` and `StagedSceneSystem` (v0.123) change a scene with the game's progress. Progress is a set of opaque string keys the game answers for (`progress: fn (string $key): bool`). A part is shown, hidden or made solid per key; a mover travels from its rest pose to an end pose; a short demonstration plays when a key was just completed, and a key found any other way (a loaded game) settles silently.

- Since v0.125 a `StagedDriver` can keep a key running after its repair (`runs($key)`), and `StagedSignal` switches a `Signals` channel so belts and spins start from the repair on.
- Since v0.166 `Staging\Grid\GridTimeline` and `GridRunDriver` replay a recorded run on a grid (a robot, gantry or claw) on a staged machine: `GridTimeline::fromStates([[x, z, heading, action], ...])`, then `pose($t)`. The engine only replays; what stops a drive is the game's rule.
- Planted beds grow through the stages with the game's progress (v0.165): set `BedGrowth::$progress` (0..1) on an entity with `FoliageInstances`; `BedGrowthSystem` walks the plants through `GrowthStage` Bare, Sprouting, Half, Full and Bloom, with a seeded lag per plant. Register it before `FoliageInstanceSystem`.

## Progress Boards

`ProgressBoard`, `ProgressBoardSystem` and `ProgressBoardPrefab` (v0.159) make a sign with up to three lines and a progress bar. The meaning of a line is the game's.

```php
use PHPolygon\Prefab\ProgressBoardPrefab;
use PHPolygon\System\ProgressBoardSystem;

ProgressBoardPrefab::place($builder, 'Pier_Board', $center, $normal, 1.6, 0.9, 'sign_plate', 'bar_track', 'bar_fill',
    new SurfaceText(color: $ink, background: $paper));
$world->addSystem(new ProgressBoardSystem(fn (string $key, array $params): string => $locale->t($key, $params), $engine->events));

$board->setLine(0, 'board.build', ['name' => 'Pier']);   // a translation key with parameters
$board->setText(1, 'ready string');                      // or a ready string, which wins
$board->setProgress(0.4);
$board->activate();                                      // the player used it: ProgressBoardActivated is dispatched
```

The board redraws only on change; an optional `$stamp` closure (a number that changes with the language) redraws every board after a language switch. The fill is a child that grows from the track's left end. The engine has no interaction on the main line, so the game calls `activate()` from whatever it uses (a prompt, a click).
