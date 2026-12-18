# Systems

Systems own cross-entity logic. They iterate components across multiple entities.

## Built-in Systems

### Rendering

| System | Purpose |
|---|---|
| `Renderer3DSystem` | Collects `MeshRenderer` + `Transform3D`, builds `RenderCommandList`; `setWaveState()`, `setWaveInertia()` and `setWaveClockFollowsAnimation()` let the game drive the wave animation (see [Water and Weather](/guide/water-and-weather#wave-animation-controls)) |
| `Renderer2DSystem` | Renders `SpriteRenderer` entities via the 2D renderer |
| `Camera3DSystem` | Updates 3D view/projection matrices, pushes `SetCamera` command |
| `Camera2DSystem` | Updates the active 2D camera |
| `IsometricCameraSystem` | Drives `IsometricCamera` components: computes eye position from orbit parameters, emits `SetCamera` |
| `FollowCameraSystem` | Eases a camera entity toward a framing derived from a named target entity; reads `FollowCamera` |
| `InstancedTerrainSystem` | Renders instanced terrain via `DrawMeshInstanced` commands |
| `UISystem` | Manages UI layers and widget rendering |
| `OutlineSystem` | Emits `DrawOutline` for every enabled `Outline`; register before `Renderer3DSystem` |
| `LightConeSystem` | Draws the visible beam of every lit `LightCone` + `SpotLight` in view |
| `BillboardSystem` | Rotates every `Billboard` entity to face the active camera each frame |
| `PlanarMirrorSystem` | Picks the best `PlanarMirror` component each frame and emits a `SetPlanarMirror` command |
| `FigureFacingSystem` | Turns a addressed figure to look at the viewer (head first, then body) and returns it to its authored pose afterwards; driven by `FigureFacing` components; writes world matrices directly so its order relative to `Transform3DSystem` does not matter |
| `FirstPersonBodySystem` | Places every `FigureBodyPart` relative to the driven character each frame and animates walking, jumping and head pitch; limbs use 2-bone forward kinematics. Requires a `BodyDriverInterface` component (e.g. `ShooterController`) to supply yaw and pitch |
| `ReflectionProbeSystem` | Binds the local reflection probes nearest to the camera for the snippet library |
| `SurfaceTextSystem` | Keeps every `SurfaceText` on its current text and language |
| `FoliageInstanceSystem` | Draws `FoliageInstances` as static instanced batches |
| `GrassSystem` | Grass blades of every `GrassField` near the camera; sends `GrassBender` positions to the shader |
| `EmissiveAreaLightSystem` | Emits point lights from `EmissiveAreaLight` components |
| `HeatHazeSystem` | Feeds `HeatSource` positions and intensities to the heat-haze post-process pass |
| `DecalSystem` | Sends the nearest `DecalVolume` boxes to the mesh shader for projected decals |
| `SunShaftsSystem` | Inputs the sun position and sky parameters into the sun-shafts post-process pass |
| `AtmosphereFogSystem` | Derives atmospheric scattering fog from `Atmosphere` + `DayNightCycle` and emits `SetFog` |
| `CompositingSystem` | Orchestrates multi-layer rendering for entities with `SceneRenderer` |
| `AgingSystem` | Sends `AgingVolume` boxes to the mesh shader for the material weathering path |
| `ParticleSystem` | Simulates and draws `ParticleEmitter` entities |
| `WaterDisturbanceSystem` | Wake trails and swimmer rings of every `WaterDisturber` |
| `FrameBudgetSystem` | Runs a Fiber-based job for one budget slice per frame; restarts when its input signature changes |

The systems in the lower half of this table read the camera of the frame: register them after `Camera3DSystem` and before `Renderer3DSystem`.

### Gameplay

| System | Purpose |
|---|---|
| `CollectibleSystem` | Picks up `Collectible` entities when a `PlatformerController` comes within range; awards score + coins to `PlatformerGameState` |
| `GoalSystem` | Sets `PlatformerGameState::$status = Won` and awards score when a `PlatformerController` reaches a `Goal` |
| `MoverSystem` | Advances `Mover` entities by per-tick velocity with optional homing, and despawns them past `$despawnDistance` |
| `SpawnerSystem` | Emits enemy entities from each `Spawner` on its interval, respecting `$maxAlive` and `$totalToSpawn` |
| `WeaponSystem` | Fires every `Weapon` off cooldown (player `$firing` intent or enemy `$autoFire`); spawns `Projectile` entities or applies hitscan damage |
| `DamageSystem` | Resolves projectile ↔ `Health` overlaps, body-contact (ramming) damage and i-frame countdown; awards score on enemy kills |
| `PatrolSystem` | Oscillates `Patrol` entities back and forth along one world axis; yaws each to face its travel direction |
| `PerceptionSystem` | Alerts `Perception` components via sight, proximity, incoming damage, shot noise and ally calls; run before systems that act on `$alerted` |
| `MeleeSystem` | Runs `MeleeAttack` wind-up while an opponent is in reach, then applies damage through `DamageSystem` |
| `PlatformerControllerSystem` | Frame-based arcade platformer movement: input → acceleration + friction + jump + gravity; resolves against `BoxCollider3D` solids; costs a life on falling below `$killPlaneY` |
| `PlatformerAnimationSystem` | Procedural run-cycle (swinging `PlatformerLegSegment`s), jump pose and invulnerability blink; run before `Transform3DSystem` |
| `ShooterControllerSystem` | Drives the `ShooterController` player: planar strafing or mouse-look + WASD; sets `Weapon::$firing` and `$aim` each tick |
| `ProjectileSystem` | Integrates `Projectile` positions by per-tick velocity and despawns on lifetime expiry |
| `StompSystem` | Resolves `PlatformerController` ↔ `Stompable` contact: stomp from above defeats the enemy and bounces the player |
| `SpinBobSystem` | Idle decoration animation (spin + bob) for every `SpinBob` entity |
| `StagedSceneSystem` | Sole writer of visibility and collider states of `StagedPart` entities; animates `StagedMover` transforms and `StagedSignal` channels from progress keys |
| `SkinnedMeshRendererSystem` | Emits `DrawSkinnedMesh` commands for every `SkinnedMeshRenderer`; register after `Camera3DSystem`, before `Renderer3DSystem` |
| `SwarmSystem` | GPU flocks and schools: one compute dispatch per `Swarm` steers agents and writes instance matrices; CPU fallback when compute is unavailable |
| `WorldTextSystem` | Projects `WorldText` entities to screen space and emits `DrawWorldText` commands; register after the camera system |

### Physics

| System | Purpose |
|---|---|
| `Physics3DSystem` | 3D collision detection, character controller, capsule vs AABB |
| `Physics2DSystem` | 2D collision detection |
| `RigidBody3DSystem` | Integrates rigid body velocities and applies forces |
| `DoorSystem` | Updates hinge and linear joints with damping and angle/distance limits |

### Environment

| System | Purpose |
|---|---|
| `DayNightSystem` | Drives day/night cycle, updates sun direction, sky colors, ambient light, fog |
| `WindSystem` | Advances wind time, modulates intensity with layered gusts |
| `WeatherSystem` | Manages weather state transitions (Clear/Cloudy/Rain/Snow/Storm/Fog) |
| `PrecipitationSystem` | Renders rain and snow particles |
| `RainShowerSystem` | Ground-level rain-ring and puddle effects |
| `SeasonSystem` | Updates seasonal parameters |
| `EnvironmentalSystem` | Base environmental simulation |
| `AtmosphericEnvironmentalSystem` | Extends EnvironmentalSystem for atmospheric physics |
| `InteriorVolumeSystem` | Applies interior light masking from `InteriorVolume` boxes |
| `WindLeavesSystem` | Loose leaf particles that drift with the wind |

### Navigation & Motion

| System | Purpose |
|---|---|
| `NavigationSystem` | Moves `NavMeshAgent` entities along NavMesh paths and authored waypoints; rebuilds `NavMeshSurface` meshes when needed |
| `HumanoidWalkSystem` | Walk animation, facing and footing for `HumanoidWalker` figures; turns each figure root to face its agent velocity and swings limb parts; optionally pins feet to the floor using a ground sampler. Register after `NavigationSystem` and before `Transform3DSystem` |
| `SignalMotionSystem` | Drives `SignalTrack` / `SignalSpin` / `SignalSwitch` from `Signals` channels; register before `Transform3DSystem` |
| `PosePlayerSystem` | Plays `PosePlayer` clips onto bound figure parts; register before `Transform3DSystem` |
| `TerrainRegenerationSystem` | Triggers `Terrain` and `TerrainScatter` rebuilds when inputs change |

### Gates, Transport and World Props

See [World Motion](/guide/world-motion).

| System | Purpose |
|---|---|
| `RollerShutterSystem` | Moves `RollerShutter` gates (slats and portcullis), applies triggers, delays, obstruction rules and crush damage; register before `Physics3DSystem` |
| `RouteFollowerSystem` | Moves `RouteFollower` entities along their routes, waits for obstacles and gates, runs `TransportRun` cycles; register before `SignalMotionSystem`, `RollerShutterSystem` and `Physics3DSystem` |
| `HaulLinkSystem` | Places hauling figures at the handles of their carrier; after `RouteFollowerSystem` and `NavigationSystem`, before `HumanoidWalkSystem` |
| `HaulerBrainSystem` | Picks jobs per round, rests and pairs breaks for `HaulerBrain` entities |
| `IdleSocialSystem` / `HumanoidSocialRigSystem` | Idle look-around and conversations / head turns, nods and gestures for flat-part figures without a `PosePlayer` |
| `CraneSystem` | Runs `Crane` jobs and dispatches `CraneLifted` and `CraneDelivered`; register before `Transform3DSystem` |
| `SlotStackSystem` | Draws `SlotStack`s as static instanced batches; register before `Renderer3DSystem` |
| `HerdSystem` | Moves `Grazer` herds; takes keep-out zones, threats and a ground sampler |
| `BedGrowthSystem` | Grows planted beds; register before `FoliageInstanceSystem` |
| `ProgressBoardSystem` | Writes the lines of `ProgressBoard` signs into their text and sets the bar |
| `WaterDisturbanceSystem` | Keeps wake trails and ripple rings of `WaterDisturber`s and uploads them as shader uniforms; before `Renderer3DSystem` |
| `FigureFacingSystem` / `FirstPersonBodySystem` | Turn standing figures to the viewer / place the first-person body |

### Transform & Hierarchy
| System | Purpose |
|---|---|
| `Transform3DSystem` | Updates `Transform3D` world matrices from parent/child hierarchy |
| `HierarchySystem` | Updates `Transform2D` world matrices based on 2D hierarchy |

### Input & Audio

| System | Purpose |
|---|---|
| `InputMapSystem` | Processes input bindings and dispatches input actions |
| `AudioSystem` | Manages audio playback, stops sources on entity destroy |
| `AudioListenerSystem` | Keeps the spatial-audio listener on the active 3D camera |

## Custom Systems

```php
use PHPolygon\ECS\AbstractSystem;
use PHPolygon\ECS\World;

class DamageSystem extends AbstractSystem
{
    public function update(World $world, float $dt): void
    {
        foreach ($world->query(Health::class, DamageReceiver::class) as $entity) {
            $health = $entity->get(Health::class);
            $receiver = $entity->get(DamageReceiver::class);

            foreach ($receiver->pendingDamage as $damage) {
                $health->damage($damage);
            }
            $receiver->pendingDamage = [];

            if ($health->isDead()) {
                $world->destroyEntity($entity->id);
            }
        }
    }
}
```

## System Phases

Every system has an `update(World $world, float $dt)` and a `render(World $world)` method; within each, systems run in the order they were added. `World::addSystem()` takes an optional `SystemPhase` that only matters when the engine runs threaded subsystems (`ext-parallel`):

| Phase | When | Typical use |
|---|---|---|
| `SystemPhase::MainThread` (default) | Before thread results arrive | Input, camera, player movement |
| `SystemPhase::Threaded` | Handled by the thread scheduler, skipped on the main thread | Work moved to a worker |
| `SystemPhase::PostThread` | After thread results are applied | Transform propagation |

```php
use PHPolygon\ECS\SystemPhase;

$world->addSystem(new Transform3DSystem(), SystemPhase::PostThread);
```

## Naming Convention

System classes use noun + `System` suffix: `Renderer3DSystem`, `Physics3DSystem`.
