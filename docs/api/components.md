# Components

All components extend `AbstractComponent` and use `#[Serializable]` for automatic serialization. Attributes live in `PHPolygon\ECS\Attribute`.

## 3D Components

| Component | Key Properties | Purpose |
|---|---|---|
| `Transform3D` | `position: Vec3`, `rotation: Quaternion`, `scale: Vec3`, `parentEntityId: ?int` | World/local transform with hierarchy |
| `Camera3DComponent` | `fov: float`, `near: float`, `far: float`, `projectionType: ProjectionType`, `active: bool` | Projection settings |
| `MeshRenderer` | `meshId: string`, `materialId: string`, `castShadows: bool`, `visible: bool`, `renderLayers: int` | Renderable mesh |
| `SceneRenderer` | `renderLayer: RenderLayer`, `clearDepth: bool`, `enabled: bool`, `sortOrder: int` | Tags an entity for layer-based compositing; `CompositingSystem` groups entities by layer and renders each in order; `clearDepth: true` discards depth before this layer so HUD elements are never occluded by 3D geometry |
| `SkinnedMeshRenderer` | `parts: list<{mesh, material, castShadows?}>`, `castShadows`, `visible`, `hiddenFromMainCamera`, `renderLayers`, `poseEntityId` | A skinned figure posed on the GPU; driven by `SkinnedMeshRendererSystem` |
| `ProceduralMesh` | `nodes: list<array>`, `output: string`, `meshId: string` | Node-graph description of a procedurally generated mesh; `ProceduralMeshEvaluator` turns it into geometry |
| `RawMesh` | `vertices: float[]`, `normals: float[]`, `uvs: float[]`, `indices: int[]`, `meshId: string` | Mesh stored as flat vertex/normal/UV arrays and triangle indices (no generating graph). Used for meshes edited vertex-by-vertex in the editor or imported from a file. Call `toMeshData()` to get a `MeshData` to publish under the sibling `MeshRenderer`'s `$meshId` |
| `Swarm` | `meshId`, `materialId`, `count`, `radius`, `height`, `speed`, `agentScale`, `kind` (`birds`/`fish`), `seed` | GPU flock or school circling the entity position; `SwarmSystem` steers agents via compute or CPU fallback |
| `DirectionalLight` | `direction: Vec3`, `color: Color`, `intensity: float` | Sun/moon light |
| `PointLight` | `color: Color`, `intensity: float`, `radius: float`, `castsShadow: bool` | Positional light |
| `SpotLight` | `direction: Vec3`, `color: Color`, `intensity: float`, `range: float`, `angle: float`, `penumbra: float`, `castsShadow: bool` | Cone light |
| `RectAreaLight` | `width: float`, `depth: float`, `color: Color`, `intensity: float`, `range: float` | One-sided rectangular area light |
| `EmissiveAreaLight` | `materialId: string`, `radius: float`, `scale: float` | An emissive material that lights its surroundings |
| `AmbientLight` | `color: Color`, `intensity: float` | Scene ambient light |
| `LightCone` | `density`, `length`, `edgeSoftness`, `axisFade`, `maxDistance`, `enabled` | Visible beam of the `SpotLight` on the same entity |
| `Outline` | `enabled: bool`, `color: Color`, `widthPx: float`, `includeChildren: bool` | Screen-space outline around the entity's mesh |
| `SurfaceText` | `text` or `textKey`, `width`, `height`, `color`, `background`, `fontId` | Text fixed on a surface in world space, by literal or translation key |
| `WorldText` | `text`, `fontSize`, `color`, `maxDistance` | Screen-facing label at a world position |
| `Billboard` | `mode: BillboardMode` | Makes the entity's mesh always face the camera (`Full` or `AxisY` cylindrical) |
| `IsometricCamera` | `zoom`, `angle`, `pitch`, `distance`, `near`, `far`, `active`, `smoothing` | Orthographic isometric/top-down camera orbiting a target point; driven by `IsometricCameraSystem` |
| `FollowCamera` | `targetName`, `lerpFactor`, `positionScale/Offset`, `lookScale/Offset` | Third-person follow camera that eases toward a target entity; driven by `FollowCameraSystem` |
| `PlanarMirror` | `width`, `height`, `resolutionScale`, `maxDistance`, `updateEvery`, `layerMask`, `blur` | Planar mirror rectangle; `PlanarMirrorSystem` picks one per frame and emits a `SetPlanarMirror` command |

## 2D Components

| Component | Key Properties | Purpose |
|---|---|---|
| `Transform2D` | `position: Vec2`, `rotation: float`, `scale: Vec2`, `parentEntityId: ?int` | 2D transform with hierarchy |
| `Camera2DComponent` | `zoom: float`, `bounds: ?Rect`, `active: bool` | 2D orthographic camera |
| `SpriteRenderer` | `textureId: string`, `region: ?Rect`, `color: Color`, `layer: int`, `flipX/Y: bool`, `opacity: float` | 2D sprite rendering |

## Physics 3D Components

| Component | Key Properties | Purpose |
|---|---|---|
| `CharacterController3D` | `height`, `radius`, `stepHeight`, `slopeLimit`; runtime: `isGrounded: bool`, `state: CharacterState` (`Walking`/`Falling`/`Seated`/`Mounted`/`Animated`), `coupledToEntity: ?int` | Capsule collision controller; `state` and `isGrounded` are written by `Physics3DSystem` each tick – read them to know if the character is in the air or coupled to a vehicle/seat |
| `RigidBody3D` | `bodyType: BodyType`, `mass`, `gravityScale`, `linearDamping`, `restitution`, `friction` | Physics body (Static/Kinematic/Dynamic) |
| `BoxCollider3D` | `size: Vec3`, `offset: Vec3`, `isTrigger: bool`, `isStatic: bool` | AABB box collider |
| `MeshCollider3D` | `meshId: string`, `isStatic: bool`, `isTrigger: bool` | Triangle mesh collider with BVH |
| `HeightmapCollider3D` | `gridWidth`, `gridDepth`, `worldMinX/MaxX/MinZ/MaxZ` | O(1) terrain collision |
| `HingeJoint` | `anchorOffset: Vec3`, `axis: Vec3`, `angle`, `minAngle`, `maxAngle`, `damping` | Revolute joint for doors/gates |
| `LinearJoint` | `slideAxis: Vec3`, `position`, `minPosition`, `maxPosition`, `damping` | Prismatic joint for sliding doors |

## Physics 2D Components

| Component | Key Properties | Purpose |
|---|---|---|
| `RigidBody2D` | `velocity: Vec2`, `mass`, `drag`, `angularVelocity`, `gravityScale`, `restitution`, `isKinematic` | 2D physics body |
| `BoxCollider2D` | `offset: Vec2`, `size: Vec2`, `isTrigger: bool` | 2D box collider |

## Environmental Components

| Component | Key Properties | Purpose |
|---|---|---|
| `Atmosphere` | `cloudBaseAltitude`, `airPressure` | Atmospheric simulation (pressure, visibility, thermals) |
| `Wind` | `baseIntensity`, `gustiness`, `gustFrequency`, `rainWind`, `snowWind` | Wind simulation with layered gusts; `rainWind` and `snowWind` (default 0) add wind with the rain and snow intensity |
| `DayNightCycle` | `timeOfDay: float`, `dayDuration`, `speed`, `paused: bool`, `lunarCycleDays` | Day/night cycle (0.0-1.0 time) |
| `Weather` | `cloudCoverage`, `humidity`, `transitionDuration` | Weather state machine (Clear/Cloudy/Rain/Snow/Storm/Fog) |
| `Season` | `yearProgress`, `yearDuration`, `speed` | Seasonal cycle (spring/summer/fall/winter) |

## Animation Components

| Component | Key Properties | Purpose |
|---|---|---|
| `PalmSway` | `swayStrength`, `phaseOffset`, `isTrunk: bool` | Wind-driven sway for vegetation |
| `ParticleEmitter` | `rate`, `lifetime`, `velocity`, `velocityJitter`, `gravity`, `startSize/endSize`, `startColor/endColor`, `maxParticles`, `renderMode`, `spawnRadius`, `activeDistance` | GPU-friendly particle source (sparks, smoke, dust) |

## Character Animation

These components drive procedural character animation for humanoid figures and first-person bodies. They live in the `PHPolygon\Component` namespace alongside the physics components.

| Component | Key Properties | Purpose |
|---|---|---|
| `HumanoidWalker` | `strideRate: float` (rad/m), `walkSpeed: float` | Marks a figure as a walking humanoid with flat limb-part children (`Leg_0`, `Shin_0`, etc.). `HumanoidWalkSystem` turns the root to face the agent velocity and swings the limbs; run it after `NavigationSystem` and before `Transform3DSystem` |
| `FigureBodyPart` | `part: string` (one of `PART_*` constants), `pivotOffset: Vec3`, `restCenter: Vec3`, `swingAmp: float`, `swingSign: int`, `followsPitch: bool`, `chainId`, `chainRole`, `upperLen`, `lowerLen`, `hideInFirstPerson: bool` | One body-part mesh of a first-person character (head, torso, arm, leg, etc.). Placed and animated each frame by `FirstPersonBodySystem`. Two-bone limb chains share a `chainId`; `chainRole` is `upper`/`lower`/`end` |
| `FigureFacing` | `baseYaw: float`, `turnSpeed: float`, `anchor: Vec3`, `entityPrefix: string`, `lookRange: float` | Runtime-only facing state for a figure that turns to look at the viewer. Attach to the figure's root; `FigureFacingSystem` reads it. Not serialised – build it in code where the anchor and part prefix are known |

### `FigureBodyPart::PART_*` constants

```php
FigureBodyPart::PART_HEAD, PART_HAIR, PART_NECK, PART_TORSO, PART_HIP,
PART_ARM_LEFT, PART_ARM_RIGHT, PART_ARM_LOWER_LEFT, PART_ARM_LOWER_RIGHT,
PART_HAND_LEFT, PART_HAND_RIGHT,
PART_LEG_LEFT, PART_LEG_RIGHT, PART_LEG_LOWER_LEFT, PART_LEG_LOWER_RIGHT,
PART_FOOT_LEFT, PART_FOOT_RIGHT
```

## Environment Volumes

| Component | Key Properties | Purpose |
|---|---|---|
| `HeightFog` | `density`, `falloff`, `baseHeight`, `color` | Fog that thins out with height |
| `FogVolume` | `halfExtents: Vec3`, `density`, `color`, `edge` | A local box of fog |
| `HeatSource` | `radius`, `strength` | Heat haze above hot things |
| `DecalVolume` | `halfExtents: Vec3`, `kind`, `color`, `strength` | Projects a decal onto the surfaces inside the box |
| `AgingVolume` | `halfExtents: Vec3`, `age`, `edge` | Weathers the surfaces inside the box |
| `InteriorVolume` | `halfExtents: Vec3`, `strength` | Marks an interior for the interior light mask |

## Gameplay

Gameplay components live in `PHPolygon\Component` and use the `Gameplay` category in the inspector.

### Arcade Platformer

| Component | Key Properties | Purpose |
|---|---|---|
| `PlatformerController` | `halfExtents: Vec3`, `moveAccel`, `airAccel`, `friction`, `maxSpeed`, `jumpVelocity`, `gravity`, `killPlaneY` | Frame-based arcade platformer body (alternative to `CharacterController3D`); resolved against `BoxCollider3D` solids by `PlatformerControllerSystem` |
| `PlatformerGameState` | `score`, `coins`, `lives`, `status: PlatformerStatus` | Persistent run state (score, lives, win/game-over); one per scene |
| `PlatformerLegSegment` | `hipEntityId`, `swingSign` | A limb joint for `PlatformerAnimationSystem`'s procedural run-cycle |

### Arcade Shooter

| Component | Key Properties | Purpose |
|---|---|---|
| `ShooterController` | `mode: ShooterMovement` (`Planar`/`FirstPerson`), `moveSpeed`, `boundsMin/Max`, `sensitivity`, `eyeHeight` | Marks the player avatar; `ShooterControllerSystem` reads input and drives movement |
| `ShooterGameState` | `score`, `lives`, `status: ShooterStatus` | Persistent run state for the shooter layer |
| `ShooterIntent` | `move: Vec3`, `aim: Vec3`, `fire: bool` | Externally injected intent (replays, AI) for a first-person `ShooterController` |

### Combat & Weapons

| Component | Key Properties | Purpose |
|---|---|---|
| `Health` | `maxHp`, `team: Team`, `invulnFrames`, `scoreOnDeath`, `despawnOnDeath`, `contactRadius`, `contactDamage` | Hit points + faction (`Team::Player`, `Enemy`, `Neutral`) for any combatant; `DamageSystem` subtracts damage and despawns at zero |
| `Weapon` | `mode: WeaponMode` (`Projectile`/`Hitscan`), `fireRate`, `damage`, `projectileSpeed`, `projectileLifetime`, `range`, `muzzleOffset` | Gun on a combatant; `WeaponSystem` fires it on `$firing` intent or `$autoFire` once the cooldown elapses |
| `WeaponReliability` | `jamChance`, `overrideAim: Vec3` | Optional misfire probability and AI aim override for a `Weapon` |
| `Projectile` | `velocity: Vec3`, `damage`, `lifetime`, `team: Team`, `hitRadius`, `stoppedByColliders` | Flying shot from `WeaponSystem`; `ProjectileSystem` moves it and `DamageSystem` applies hits |
| `MeleeAttack` | `range`, `damage`, `windup`, `cooldown`, `requiresLineOfSight` | Close-range attack with a wind-up; `MeleeSystem` starts it when an opponent is in reach |
| `Perception` | `sightRange`, `proximityRange`, `callRadius`, `eyeHeight` | What a combatant notices; `PerceptionSystem` sets `$alerted` on sight, proximity, damage, shot noise or ally calls |

### Level Objects

| Component | Key Properties | Purpose |
|---|---|---|
| `Collectible` | `score`, `coinValue`, `radius`, `playerYOffset` | A pickup; `CollectibleSystem` awards score + coins when a `PlatformerController` comes within `$radius` |
| `Goal` | `radius`, `score`, `lifeBonus` | Level goal; `GoalSystem` sets `PlatformerGameState::$status = Won` when reached |
| `Stompable` | `contactRadius`, `bodyHeight`, `stompHeight`, `bounceVelocity`, `score`, `squashScale`, `squashFrames` | An enemy that is defeated by a jump-on (Goomba rule); `StompSystem` resolves contact with `PlatformerController` |
| `Spawner` | `interval`, `areaMin/Max: Vec3`, `maxAlive`, `totalToSpawn`, `enemyMeshId`, `enemyMaterialId`, `enemyScale`, `enemyHp`, `enemyVelocity` | Emits enemy entities over time; `SpawnerSystem` creates one every `$interval` ticks in the spawn volume |

### Movement Helpers

| Component | Key Properties | Purpose |
|---|---|---|
| `Mover` | `velocity: Vec3`, `homingRate`, `homingTeam: Team`, `despawnDistance` | Constant-velocity travel with optional homing toward the nearest `Health` of a team; `MoverSystem` integrates position |
| `Patrol` | `axis: PatrolAxis` (`X`/`Y`/`Z`), `min`, `max`, `speed` | Back-and-forth oscillation along one world axis; `PatrolSystem` also yaws the entity toward its travel direction |
| `SpinBob` | `spinSpeed: Vec3`, `bobAmplitude`, `bobFrequency`, `phaseOffset`, `bobAbsolute` | Idle decoration: constant spin + sinusoidal bob (or `|sin|` hop when `$bobAbsolute`); `SpinBobSystem` |

### Staged Scenes

| Component | Key Properties | Purpose |
|---|---|---|
| `StagedDemonstration` | `phases: list<StagedPhase>`, `progress: string[]` | Orchestrates a multi-phase scene change and plays a short demonstration when progress is made |
| `StagedPart` | `stages: array`, `colliderStages: array` | A mesh/collider whose visibility and trigger state changes with scene progress; driven by `StagedSceneSystem` |
| `StagedMover` | `stages: array`, `speed` | An entity whose local transform changes with scene progress, animated at `$speed` |
| `StagedSignal` | `channel`, `stages: array` | A `Signals` channel whose value changes with scene progress |

## Vegetation, Navigation and Motion

| Component | Key Properties | Purpose |
|---|---|---|
| `FoliageInstances` | `variant: string` | Instanced plants of one variant (drawn by `FoliageInstanceSystem`) |
| `GrassField` | `minX/minZ/maxX/maxZ`, `groundAt`, `mask`, `baseColor`, `tipColor`, `seed` | Area that grows grass blades near the camera |
| `GrassBender` | `radius`, `enabled` | Grass blades within `$radius` m bend away from this entity; `GrassSystem` sends the nearest benders to the shader |
| `NavMeshAgent` | `speed`, `angularSpeed`, `acceleration`, `stoppingDistance`, `avoidanceRadius` | Follows NavMesh paths and authored waypoints |
| `NavMeshSurface` | `cellSize`, `agentHeight`, `agentRadius`, `agentMaxClimb`, `agentMaxSlope` | Marks an entity as a NavMesh source; `NavigationSystem` rebuilds the mesh from geometry it covers |
| `NavMeshObstacle` | `radius`, `height`, `carve`, `carvingMoveThreshold` | Dynamic obstacle that carves into the NavMesh at runtime |
| `Signals` | `bools`, `numbers` | Named channels that drive signal motion |
| `SignalTrack` / `SignalSpin` / `SignalSwitch` | `points`, `speed`, `runChannel` / `axis`, `speed` / `channel`, `invert` | Items moving along a track / a spinning part / a part switched by a channel |
| `PosePlayer` | `rig`, `bindings`, `clip` | Plays pose clips onto a figure built from parts |
| `WaterDisturber` | `kind`, `strength` | Leaves wakes or rings on the water surface |

## Gates, Transport and World Props

See [World Motion](/guide/world-motion) for the full descriptions.

| Component | Key Properties | Purpose |
|---|---|---|
| `RollerShutter` | `width`, `height`, `leaf` (`Slats` / `Portcullis`), `openSpeed`, `closeSpeed`, `proximity`, `manual`, `command`, `locked`, `closeDelay`, `obstruction` (`Reverse` / `Stop` / `Crush`) | A roller shutter or portcullis state machine; `RollerShutterSystem` moves it |
| `GateActivator` | `opens`, `blocks` | Marks a body (vehicle, carrier) that opens and blocks gates |
| `RouteFollower` | `speed`, `end`, `acceleration`, `width`, `length`, `height`, `avoidAgents`, `avoidStatic`, `followSlope`, `maxYawRate`, `holdGates`, `hideWhenFar` | Drives an entity along a route and waits for what is in the way |
| `RouteObstacle` | - | Marks a body that route followers wait for |
| `TransportRun` | `manual`, `machine`, `tier`, `totalItems`, `cargoOrder` | Load - drive - unload - return cycle on a `RouteFollower` |
| `HaulLink` | carrier, handles, stand point | Puts a humanoid at a carrier's handles to push, pull or carry |
| `HaulerBrain` | `key`, `partner`, `figureId`, `offset` | Work cycle of a hauler: jobs per round, rests, paired breaks |
| `Crane` / `CranePart` | `request($from, $to, $tag)` / part role | Overhead, portal or dockside crane made of nested entities |
| `SlotStack` | `meshId`, `materials`, `columns`, `rows`, `levels`, `slot`, `gap`, `count`, `seed`, `yawJitter` | Stack of equal things (containers, pallets, crates) drawn as one instanced batch per material |
| `Grazer` | `herd`, `radius`, `speed`, `grazeMin`, `grazeMax`, `spacing`, `cohesion`, `fleeRadius`, `fleeSpeed` | Animal that grazes, walks and flees |
| `ProgressBoard` | lines (`setLine`, `setText`), `progress` | A sign with up to three lines and a progress bar |
| `BedGrowth` | `progress`, `sproutAt`, `halfAt`, `fullAt`, `bloomAt`, `stagger`, `rate` | Planted bed whose plants grow through `GrowthStage`s with the game's progress |
| `IdleLook` / `Conversation` | `seed`, `range`, `headRange`, `period` / halves per figure | Looking around and conversations of standing figures |
| `HumanoidHaul` | `push()`, `pull()`, `carry()`, `weight` | Hands on two grips by inverse kinematics while hauling |

## Terrain Components

| Component | Key Properties | Purpose |
|---|---|---|
| `Terrain` | `gridWidth`, `gridDepth`, `sizeX`, `sizeZ`, `minHeight`, `maxHeight`, `heights: string` (base64 uint16), `chunkSize`, `meshIdPrefix`, `materialId`, `castShadows: bool`, `generateCollider: bool` | Heightmap terrain: rebuilds itself into chunked `MeshRenderer` children and an optional `HeightmapCollider3D`; call `setHeightmap(HeightmapData)` to replace the data, `toHeightmap()` to decode it; `TerrainRegenerationSystem` watches the properties and calls `rebuild()` when they change |
| `InstancedTerrain` | `meshId: string`, `matricesByMaterial: array<string, list<Mat4>>` | Pre-computed instanced terrain |
| `TerrainScatter` | `sets: list<array>`, `instanceLimit` | Scatters objects (trees, rocks, grass) over a sibling `Terrain` using density maps and rules; `TerrainRegenerationSystem` rebuilds instances when inputs change |

## Activity

The activity system tiers entities (Visible → Near → Far → Dormant) by distance to the camera to save CPU time.

| Component | Key Properties | Purpose |
|---|---|---|
| `Relevance` | `mode: RelevanceMode` (`Auto`/`Near`/`AlwaysVisible`/`AlwaysDormant`), `radius` | Opts an entity into automatic activity tiering by `ActivitySystem`; attach only to the root of a `Transform3D` subtree |
| `ActivityRegion` | `tag: string`, `wakeRadius` | Groups entities into a named region that `ActivityService::requestAwake()` can force awake regardless of distance |

## Audio Components

| Component | Key Properties | Purpose |
|---|---|---|
| `AudioSource` | `clipId: string`, `volume: float`, `loop: bool`, `playOnAwake: bool` | Audio playback |

## Utility Components

| Component | Key Properties | Purpose |
|---|---|---|
| `NameTag` | `name: string` | Entity name for debugging/referencing |

## Custom Components

```php
use PHPolygon\ECS\AbstractComponent;
use PHPolygon\ECS\Attribute\Serializable;
use PHPolygon\ECS\Attribute\Property;
use PHPolygon\ECS\Attribute\Category;
use PHPolygon\ECS\Attribute\Range;
use PHPolygon\ECS\Attribute\Hidden;

#[Serializable]
#[Category('Gameplay')]
class Inventory extends AbstractComponent
{
    #[Property]
    public int $maxSlots = 20;

    #[Property(editorHint: 'slider')]
    #[Range(min: 0, max: 100)]
    public int $weight = 0;

    #[Hidden]
    public array $items = [];

    public function addItem(string $itemId): bool
    {
        if (count($this->items) >= $this->maxSlots) {
            return false;
        }
        $this->items[] = $itemId;
        return true;
    }
}
```

## Component Attributes

| Attribute | Target | Parameters | Purpose |
|---|---|---|---|
| `#[Serializable]` | Class | `?string $name` | Marks component for serialization & editor discovery |
| `#[Property]` | Property | `?string $name`, `?string $type`, `?string $editorHint`, `?string $description` | Exposes property to editor |
| `#[Hidden]` | Property | - | Hides property from editor |
| `#[Category]` | Class | `string $name` | Groups properties in inspector (Core, Rendering, Physics, etc.) |
| `#[Range]` | Property | `float $min`, `float $max` | Numeric range constraints for sliders |

## Naming Convention

Component classes use noun names without suffix: `MeshRenderer`, `BoxCollider2D`, `Transform3D`.
