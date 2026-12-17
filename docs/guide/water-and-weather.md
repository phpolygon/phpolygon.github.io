# Water and Weather

The engine draws **no water of its own**. It ships building blocks: GLSL functions that a game's shader snippet calls, the uniforms and textures behind them, and a few components and systems. The game decides colours, strengths and which blocks to use. The water blocks work with the vio shader family (php-vio) only.

## Registering the Water Library

```php
use PHPolygon\Rendering\Water\WaterShading;

WaterShading::register(coast: true, disturbances: true);   // before the renderer warms its shaders
```

`register()` declares the uniforms and registers the shader library `phpolygon_water` (`resources/shaders/lib/water/*.glsl`). An optional third argument limits it to a list of programs; the coast sampler (`u_water_coast`) costs one sampler of each listed program's budget.

## Coast Data

The coast functions read a baked `CoastTexture`: one or more `CoastField`s stored as an RGBA8 raster (R distance to the shore, G water depth, B coverage).

```php
use PHPolygon\Terrain\CoastTexture;

// a world rectangle and a raster size; the fields are baked into it (a build step: the rasters are slow)
$coast = (new CoastTexture(minX: -600.0, minZ: -600.0, maxX: 600.0, maxZ: 600.0, width: 1200, height: 1200))
    ->addField($field, offsetX: 0.0, offsetZ: 0.0)   // a CoastField: new CoastField($ground, $minX, $maxX, $minZ, $maxZ, $cell)
    ->bake();
$coast->save($path);                       // JSON header + zlib; CoastTexture::load($path) reads it back
foreach (WaterShading::coastCommands($coast, 'coast_map') as $command) {   // after loading the raster as a texture
    $commands->add($command);              // sticky render commands that bind the coast
}
```

`CoastField::waterline($ground, $level, ...)` counts only terrain above the water level as land, so a skirt running on under the water does not put the shore at its outer rim. `sample($x, $z)` decodes on the CPU like the sampler does.

### Soft Coast Edges

A seabed made of plates produces a straight, cliff-like edge when a look colours by depth. Two opt-in steps on a baked or loaded texture soften it (v0.158); run them in the bake step, not at start-up:

```php
$coast->shapeDepth(0.35, 24.0)      // lift every water texel to 0.35 m of depth per metre of round shore distance, blur over about 24 m
      ->featherCoverage(40.0)        // turn the 0/1 coverage channel into a ramp of about 40 m
      ->save($path);
```

A texture on which neither is called is byte for byte what it was.

## GLSL Functions

In the game's proc-mode snippet:

| Function | Purpose |
|---|---|
| `waterCoast(xz)` | `vec3`: signed distance to the shoreline in metres (> 0 at sea), water depth in metres, coverage. Without a coast set it answers open water 10 km out |
| `waterShoreFoam(xz, d, t, look)` | Shore foam 0..1: an edge line plus bands that run shoreward and break |
| `waterShoreFoamTuned(xz, d, t, look, tune)` | The same with tunable swash period, grain, break-up and edge strength |
| `waterShoreFoamPhased(xz, d, look, tune, travelled, swashCycles)` | The same with phases the game integrates itself |
| `waterShoreWetness(xz, landDistance, t, reach, runup, period)` | Wet band on land above the shoreline, optionally moved by the swash |
| `waterFootprint(worldPos)`, `waterLayerFade(scale, footprint)`, `waterDetailSlope(xz, t, a, b, footprint)` | Two detail wave layers that fade out under a few pixels, so far water is cheaper and does not shimmer |
| `waterCrestFoam(xz, t, amount, footprint)` | Whitecaps |
| `waterWake(xz, look)`, `waterRipples(xz, look)` | Wakes and rings from disturbers (below) |
| `waterBubble(...)`, `waterJet(...)` | An air bubble on a sphere and a velocity-stretched jet particle |

### Shore Foam

`look` is a `vec4`: `x` is the width of the edge line, `y` the spacing of the bands, `z` their speed in metres per second and `w` how far out the bands reach in metres.

Since v0.170 the bands **hang on the water**: their grain is sampled at a position carried shoreward by the distance the bands have travelled, and their break-up follows the band they belong to. A bright patch moves with its band instead of standing at a world position. The edge line stays at the shore and pulses with a swash offset along the coast, so the whole line does not flash at once.

Since v0.171 the foam is tunable. `tune` is a `vec4`:

| Component | Meaning | Default |
|---|---|---|
| `x` | Swash period in seconds (> 0) | 7 |
| `y` | Grain scale (2 = twice as fine, 0.5 = twice as coarse) | 1 |
| `z` | Break-up scale along the coast | 1 |
| `w` | Edge-line strength (0 = no line) | 1 |

`waterShoreFoam()` uses the defaults (`WATER_SHORE_FOAM_TUNE`) and renders the same image as before.

A game whose wave state changes the band speed or the swash period over time should not feed `t`, because a changed speed would make the bands jump. `waterShoreFoamPhased()` takes the **metres the bands have travelled** and the **swash phase in periods**, which the game integrates itself (with constant settings these are `t * look.z` and `t / period`). Nothing jumps when a value changes.

```glsl
vec3 coast = waterCoast(xz);
float foam = waterShoreFoamPhased(xz, coast.x, look, tune, u_foam_travelled, u_foam_cycles);
```

## Wakes and Ripples

`WaterDisturber` (component) marks an entity that leaves a trail (`WAKE`) or rings (`RIPPLE`); `strength`, `active`, `fullSpeed`, `spacing` and `interval` tune it. `WaterDisturbanceSystem` keeps each wake's trail and the rings and uploads 16 trail points and 8 rings as shader uniforms; no render target is involved.

```php
use PHPolygon\System\WaterDisturbanceSystem;

$world->addSystem(new WaterDisturbanceSystem($commandList, wakeLife: 20.0, rippleLife: 3.5,
    wakeEffect: 'water_wake', rippleEffect: 'water_ripple'));   // register after the systems that move disturbers, before Renderer3DSystem
```

With effect names the system follows the reduced-motion setting (`Reduced` slows its clock, `Frozen` stops it, `Off` clears).

## Wave Animation Controls

`Renderer3DSystem` sends `SetWaveAnimation` every frame for vertex-animated materials. By default the amplitude comes from wind and storm, and the phase is a clock of the system itself, so the waves run on two clocks (`u_time` plus the system's own). Three opt-in methods (v0.173) hand control to the game:

```php
// $renderSystem is the Renderer3DSystem instance the game added to its world
$renderSystem->setWaveState(amplitude: 0.35, frequency: 0.6);   // explicit values; null keeps the formula for that one
$renderSystem->setWaveInertia(2.0);                              // seconds to follow a change, exponential per update step
$renderSystem->setWaveClockFollowsAnimation(true);               // waves run on u_time alone
```

- `setWaveState(?float $amplitude, ?float $frequency)` replaces the wind-and-storm formula for the values you pass.
- `setWaveInertia(float $seconds)` makes amplitude and frequency follow their target gradually, so gusts do not pulse the wave height. 0 (default) follows at once.
- `setWaveClockFollowsAnimation(bool)` lets pause, slow motion, reduced motion and `setAnimationTime()` act on the waves; by default a paused animation clock does not stop the water.

All defaults are unchanged.

## Weather

- **Rain and snow can carry wind** (v0.172): `Wind::$rainWind` and `Wind::$snowWind` default to 0. `WindSystem` adds `rainWind * Weather::$rainIntensity + snowWind * Weather::$snowIntensity` to the wind's resting intensity, before the storm boost and the gusts.
- **`Weather::lightDarkness()`** (v0.115) returns 0..1: how much the weather darkens the day (cloud cover above half, rain, snow, storm and fog density, whichever is largest). Use it to gate artificial light, for example room lamps that switch on when it is dark enough, independent of the time of day.
- **`SetSkyColors`** reaches the reflection fallback (v0.161.1): `u_sky_color` and `u_horizon_color` follow the latest `SetSkyColors` command, so a night scene no longer reflects a bright day sky. Without such a command the renderer writes the old day values.
