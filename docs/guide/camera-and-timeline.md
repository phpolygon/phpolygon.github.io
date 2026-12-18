# Cameras and Timelines

The camera helpers in `PHPolygon\Camera` and the timeline helper in `PHPolygon\Timeline` are **pure classes**: they hold path maths and small state machines, take the elapsed time as an argument and never touch the renderer. The game owns the camera entity or the `SetCamera` command and applies each result itself, so the helpers are testable without a GPU.

## Camera Flights

`CameraFlight` (v0.112) is an immutable path for a cinematic fly-by; `CameraFlightPlayer` plays it.

```php
use PHPolygon\Camera\CameraFlight;
use PHPolygon\Camera\CameraFlightPlayer;
use PHPolygon\Camera\CameraPose;

$flight = CameraFlight::orbitArc($landmark, radius: 60.0, height: 25.0, startAngle: 0.0, sweepAngle: M_PI, duration: 8.0);
// or CameraFlight::approach($from, $to, $lookAt, 5.0)
// or new CameraFlight($waypoints, $lookAtOrPerWaypointList, 10.0)

$player = new CameraFlightPlayer($flight, new CameraPose($position, $yaw, $pitch), blendIn: 0.6, blendOut: 0.6);
$player->start();

// per frame
$pose = $player->advance($dt);          // position, yaw, pitch (or toQuaternion())

// Escape key
$pose = $player->cancel();              // the exact pose the flight started from; skip() does the same
```

- `CameraPose` is position, yaw and pitch in radians. Yaw 0 looks along -Z, positive yaw turns counter-clockwise seen from above, positive pitch looks up. `CameraPose::lookingAt($pos, $target)` converts a look target to yaw and pitch.
- A flight needs at least two distinct waypoints. It follows a centripetal Catmull-Rom spline at constant speed, then applies the easing (`CameraEasing::Linear`, `Smoothstep` or `EaseInOut`, default `EaseInOut`). One fixed look point or one per waypoint is allowed. Bad input throws `InvalidArgumentException`.
- `CameraFlightPlayer::poseAt($elapsed)` is pure; `advance($dt)` only accumulates time, so 60 and 144 fps agree. The timeline is `blendIn` + flight + `blendOut`, with smooth blends from and to the origin pose (0 = a cut). Finish, `cancel()` and `skip()` all end exactly at the origin pose.

### Shot Lists with CameraFlightChain

`CameraFlightChain` (v0.169) flies several flights one after the other, each with its own duration:

```php
use PHPolygon\Camera\CameraFlightChain;

$chain = new CameraFlightChain([
    ['flight' => $harbour, 'seconds' => 4.0],
    ['flight' => $skyline, 'seconds' => 3.0, 'blendIn' => 0.8],
]);
$pose = $chain->poseAt($elapsed);       // clamped to 0..totalDuration()
$index = $chain->segmentAt($elapsed);
```

A segment whose `seconds` exceed what the flight needs rests on its last pose, so a chain can hold a pose while a voice line finishes. `blendIn` 0 is a cut; otherwise the first `blendIn` seconds glide from the previous segment's final pose.

## Orbit Camera

`OrbitCamera` (v0.122) is a free view around a target, with framing, a view area and pointer control. It is not a component or system; `IsometricCamera` and `IsometricCameraSystem` remain the ECS route for a fixed orthographic view.

```php
use PHPolygon\Camera\OrbitCamera;
use PHPolygon\Camera\OrbitCameraConfig;
use PHPolygon\Camera\CameraPointerControl;
use PHPolygon\Camera\CameraPointerConfig;
use PHPolygon\Camera\OrbitSubject;

$camera  = new OrbitCamera(new OrbitCameraConfig(fov: 40.0, minDistance: 5.0, maxDistance: 120.0), distance: 40.0);
$pointer = new CameraPointerControl(new CameraPointerConfig());

// per update
$camera->setSubject(new OrbitSubject($center, $halfX, $halfZ, rise: 6.0, margin: 2.0, homeYaw: 20.0));
$camera->fit();                          // only for a new subject
$camera->update($dt, $width, $height);

// per rendered frame
$view = $camera->viewMatrix();
$projection = $camera->projectionMatrix($width, $height);
$commands->add(new SetCamera($view, $projection, $camera->consumeCut()));
$click = $pointer->update($camera, $input, new ScreenPointUnprojector($view, $projection, $width, $height));
```

- Angles are in degrees. `zoomBy()`, `pan()`, `orbit()`, `rotate()`, `tilt()`, `toggleTopView()`, `centerOn()`, `snapTo()` and `forgetHistory()` drive it; every limit, step and rate lives in `OrbitCameraConfig`.
- `setViewArea($rect)` keeps the subject in the screen space that panels leave free.
- `CameraPointerControl::update()` returns a `PointerClick` for a release that did not drag. Defaults: left button pans and clicks, right button orbits, middle button pans (and orbits with Shift).
- `consumeCut()` reports jumps only, so temporal effects reset after a real cut and not after a fast drag.
- `GroundCamera` and `OrbitingCamera` are the interfaces `CameraPointerControl` drives; a game's own orthographic map camera can implement the first and build on `SmoothGroundView`.

::: warning Open limit
The view area shifts the projection (an off-centre frustum). The screen-space AO, reflection and bounce passes rebuild view positions from the projection scale alone, i.e. as if it were centred. This is read from the shaders, not measured.
:::

## Beat Schedules

`BeatSchedule` (v0.169) is a timeline that **holds for spoken lines**. Each `Beat` names an id, a group number, an optional line key and a minimum length. A beat with a key is as long as `leadIn + lineSeconds[key] + tail`, never shorter than its minimum, so the picture waits for the voice.

```php
use PHPolygon\Timeline\Beat;
use PHPolygon\Timeline\BeatSchedule;

$schedule = new BeatSchedule(
    [
        new Beat('intro', group: 1, key: 'voice.line1', minSeconds: 3.0),
        new Beat('city',  group: 1, key: null,          minSeconds: 4.0),
    ],
    lineSeconds: ['voice.line1' => 4.2],     // the real clip length per language
    leadIn: 0.15,
    tail: 0.45,
);

$state = $schedule->at($t);        // id, group, key, start, len, local, p
$schedule->start('city');          // also length(), end(), groupStart(), beatOfKey()
$schedule->voiceCues();            // key => start of the line
$schedule->total();
```

It is a pure value object without a clock: the game supplies the clip lengths (they differ per language) and the elapsed time.
