# Humanoid Figures

Since v0.144 the engine has one figure system in `PHPolygon\Character`: a shared kit of body-part meshes, a layout that places them, a stance for standing figures, a gait for walking figures and a first-person body. It replaces the earlier DNA character system, which was removed in the same release.

Figures are built from **flat parts** (no skinning, no bone hierarchy) named `<prefix>_<part>` (default prefix `char`, for example `char_torso`). Every figure that uses the same prefix renders the same mesh ids, so a crowd batches into one instanced draw per part and material. The engine holds the body, the rig, the motion and a *neutral* head. A game passes its look as a spec and always its own material ids.

## Spec, Kit and Layout

```php
use PHPolygon\Character\HumanoidSpec;
use PHPolygon\Character\HeadSpec;
use PHPolygon\Character\FaceSpec;
use PHPolygon\Character\HumanoidKit;
use PHPolygon\Character\HumanoidLayout;

$spec = new HumanoidSpec(head: new HeadSpec(height: 0.26), face: new FaceSpec(/* ... */));
$kit = new HumanoidKit($spec, prefix: 'char');

// extra or replaced parts
$kit = $kit->withPart('backpack', fn (HumanoidSpec $s) => $backpackMesh);

$layout = new HumanoidLayout($kit);                 // optional second argument: a ground FigurePart (contact shadow)
$parts = $layout->parts([                           // role => material id; a role without an entry is not worn
    'skin' => 'skin_1', 'shirt' => 'shirt_blue', 'chest' => 'vest',
]);                                                 // list<FigurePart>: name, position, rotation, scale, meshId, role, materialId
```

- `HumanoidSpec` bundles `BodyDimensions`, `BodyProfiles`, `HeadSpec`, `HairSpec`, `FaceSpec` and `Stance`; every field has a default.
- `HumanoidKit::parts()` lists the part ids; `HumanoidKit::id()` never overwrites a mesh that is already registered, so assets registered before the build win.
- **One prefix is one spec.** `MeshRegistry` is global and the first registration wins, so a second look needs its own prefix.
- **Frames:** the kit faces +Z; yaw 0 means facing -Z. `_l` and `_r` are the figure's *own* sides: its left is +X, so side -1 (kit -X, part index `_0`) is the figure's right. A left mesh is the mirror of the right one.
- **Socket contract:** limb meshes have their origin at the top joint and hang down to -length; masses are centred; head-frame parts share the head's origin. Placement uses `BodyDimensions`, never the mesh. `SocketContract::violations()` checks an authored asset.

### Editable part assets

`KitBaker` writes every part as an editable `<id>.mesh.json` so artists can change a part in the editor:

```php
use PHPolygon\Character\KitBaker;

exit(KitBaker::run($argv, $kit, $assetDir));
```

Options: none (write only the missing parts), `--list`, `--check` (compare assets with the kit, exit code 1 on a difference), `--only=<id,...>`, `--out=<dir>` and `--force` (rewrites a part and discards editor changes).

## Standing Figures

```php
use PHPolygon\Character\FigureStance;

$stance = new FigureStance($layout);
$poses = $stance->standingTransforms($anchor, $yaw, $soles, $headYaw);   // world poses; $soles = floor heights under the feet
```

`FigureFacing` (component) and `FigureFacingSystem` turn standing figures towards a viewer:

```php
$world->addSystem(new FigureFacingSystem($stance, $activeFigure, PlayerMarker::class));
```

`$activeFigure` is a closure that says which figures are awake; the viewer is a component class. Hooks `lookRange()`, `onWake()`, `onSleep()` and `onPosed()` let a game add its own behaviour. The system queries exactly `FigureFacing` and `FigureBodyPart`.

## Walking Figures

`HumanoidWalker` plus `HumanoidWalkSystem` animate the gait from the speed that `NavMeshAgent::$currentVelocity` reports. Register the system after `NavigationSystem` and before `Transform3DSystem`.

```php
use PHPolygon\System\HumanoidWalkSystem;

$world->addSystem(new HumanoidWalkSystem($spec, ground: $floorHeightAt, plantedFeet: true));
```

- `HumanoidGait::pose($phase, $move)` is the pose alone, without a system.
- **Planted feet** (v0.145, opt-in): `plantedFeet: true` rolls the stance foot through heel, flat and ball so that its contact edge never moves, swings the other foot forward with lift and uses inverse kinematics for the legs. The phase is tied to distance (`phase += metres * $gait->strideRate()`, which the system does itself); short legs get a higher rate.
- **Settling** (v0.157): `HumanoidWalker::$settleSeconds` (default 0.25) lets the stride amplitude run to zero when the speed drops, so a stopping figure ends in exactly the rest pose instead of freezing mid-stride.

## Hauling: Push, Pull and Carry

`HumanoidHaul` (v0.154) moves both hands to two grip points by two-bone inverse kinematics and leans the upper body about the hips. Legs, feet and root height stay the gait's.

```php
use PHPolygon\Component\HumanoidHaul;

$figure->attach(HumanoidHaul::push(gripWidth: 0.5, gripHeight: 0.95, gripForward: 0.6));
$figure->attach(HumanoidHaul::pull(0.5, 0.95, gripBehind: 0.6));
$figure->attach(HumanoidHaul::carry(boxSize: new Vec3(0.5, 0.4, 0.6), boxCentre: new Vec3(0, 1.1, 0.45)));
```

- `weight` (0..1) eases from the gait's arms to the grips; removing the component puts every part back.
- `groundRelative` keeps the grip height above the floor for push and pull, so it does not dip with the hips.
- Out of reach the arm stretches towards the grip; `HumanoidLayout::armReach($side, $grip)['reach'] > 1` tells.
- While a haul is active `HumanoidWalkSystem` owns the arm, torso, neck and head transforms and rewrites them every frame. Parts the game added to the upper body lean with it when named in `extraUpperBodyParts`.
- Drawing is unchanged: batched part entities stay one instanced draw per mesh and material.

`HaulLink` and `HaulLinkSystem` (v0.155 and later) attach a hauling figure to a carrier without per-game code: the carrier publishes two handles and a stand point, and the system places the figure, turns it with the carrier, feeds its walk speed to the gait and puts it in the carrier's crew so the carrier never waits for its own hauler. `HaulLink::push(...)` and `pull(...)` configure it, `rest($yaw)` lets go and steps aside, `resume()` takes hold again. See [World Motion](/guide/world-motion#route-followers-and-transports).

## Social Behaviour

- `IdleLook` makes a standing figure look around (body heading within a range, head within a range of the body), driven by a seed and the elapsed time, never by the frame rate.
- `Conversation::start($world, $a, $b, $seed)` and `Conversation::startGroup($world, $ids, $seed)` make figures turn to each other; a shared `ConversationTimeline` decides who speaks, who gestures and who nods. A half with `gatherDistance > 0` walks up to the others first. `Conversation::stop($world, $id)` ends it.
- `IdleSocialSystem` runs both. `HumanoidSocialRigSystem` (v0.157) applies head turns, nods and a gesture to flat-part figures that have no `PosePlayer`. Mouth shapes are not built.

For clip-based work and idle animation use `PosePlayer` (`PHPolygon\Animation\PoseRig`); the gait and first-person kinematics here do not use it.

## First-Person Body

```php
use PHPolygon\Character\FirstPersonBodyBuilder;
use PHPolygon\System\FirstPersonBodySystem;

(new FirstPersonBodyBuilder($kit, $materials, height: 1.8))->build($builder);
$world->addSystem(new FirstPersonBodySystem(PlayerLook::class));   // the class implements BodyDriverInterface
```

`FigureBodyPart` marks the parts; setting `FirstPersonBodySystem::$showHiddenParts` reveals them for views from outside. Its gait is not the walker's gait.

## Preview and Tests

`PHPolygon\Testing\FigurePreview` provides fixed studio views for rendered checks: `shots($figures)`, `eyeShots($figure, $origin)`, `declareStudio($builder, $floorMeshId, $floorMaterialId, $floorPosition)` and `aim($shot, $camera, $lens)`. The caller captures the images.
