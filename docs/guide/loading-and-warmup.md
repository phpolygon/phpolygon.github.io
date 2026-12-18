# Loading and Warm-up

Start-up work falls into three groups. Work the game **needs** (fonts registered, clips loaded, systems added) belongs in `onInit`. Work that only makes the game **faster later** (bake a cache, open audio, warm a pipeline) is registered as a warm-up task. Work on a **loading screen of the game's own** is described with a `LoadingSequence`.

## Warm-up Tasks

The engine runs registered tasks after `onInit` (the engine keeps a single `onInit` callback, so register every task inside it) and before the first update, behind the splash and in slices of a time budget, so the splash keeps moving (v0.110).

```php
use PHPolygon\Runtime\Warmup\CallbackWarmupTask;

$engine->onInit(function (Engine $e) {
    $e->addWarmupTask(new CallbackWarmupTask(
        'paths',
        static function (): \Generator {            // a generator = work in slices
            foreach ($regions as $r) { bakePaths($r); yield; }    // yield 0.5; reports "half done"
        },
        labelKey: 'loading.warm.paths',             // game-side label key; null = "Warming up"
        weight: 3.0,                                // share of the bar, relative to the others
    ));
    $e->addWarmupTask(new CallbackWarmupTask('audio', fn () => $e->audio->warm(...$ids), 'loading.warm.audio', 1.0, ['paths']));
});
```

- **A task is pure acceleration.** The game must work unchanged when it never runs (opt-out, failure, closed window), so a task must not be the only place something is initialised.
- `WarmupTask` has `id()`, `labelKey()`, `weight()` (> 0), `dependsOn()` and `run(): ?\Generator`. `CallbackWarmupTask($id, $work, $labelKey, $weight, $dependsOn)` wraps a closure; a returned generator is sliced, any other return value means done.
- **Order and failure:** registration order with dependencies first. An exception ends that task only; its dependents are skipped. Failed and skipped weight counts as passed, so the bar always reaches its end.
- **Drive:** `EngineConfig::$warmupFrameBudget` (default 0.008 s, a chosen value) is the work per splash frame on top of the frame itself. `EngineConfig::$warmupLabelResolver` turns a label key into the splash text, for example through the translation catalogue. The engine splash loads no CJK font, so a game that needs one draws the label itself from `Engine::warmup()->labelKey()`.
- **Opt-out:** `EngineConfig::$warmupEnabled = false`, or the environment variable `PHPOLYGON_WARMUP=0` (also `off`, `false`, `no`) for one run.
- Tasks cannot be added after the first step ran (`LogicException`).

### Showing the Progress on Your Own Screen

`Engine::warmup()` returns the `WarmupRunner`. A game whose own screen should show the progress drives it from an `onInit` generator, one `step()` per `yield`:

```php
$engine->onInit(function (Engine $e): \Generator {
    $e->addWarmupTask(/* ... as above ... */);   // `onInit` holds one callback: register the tasks here
    $runner = $e->warmup();
    while ($runner->step(0.008)) {          // true while work is left; always runs at least one unit
        paint($runner->labelKey(), $runner->fraction());
        yield;
    }
});
```

The runner offers `fraction()` (0..1, weighted, never backwards), `labelKey()`, `onProgress(fn)`, `results()` (status, seconds, longest unit, reason) and `drain()` (to the end, without budget). One summary line per run goes to the log.

## Loading Screens of a Game

`LoadingSequence` (v0.90) is the course of a loading screen without the drawing, testable without a GPU: lines of `['step' => ..., 'label' => ..., 'ticks' => n]`.

```php
use PHPolygon\Runtime\LoadingSequence;

$loading = new LoadingSequence([
    ['step' => 'restore', 'label' => 'loading.restore', 'ticks' => 1],
    ['step' => 'grass', 'label' => 'loading.surroundings', 'ticks' => 4],
], minSeconds: 0.8);
$loading->setTicks('grass', count($radii));      // fit a line not yet begun to what the work before it found; 0 drops it

// once per frame shown
$next = $loading->next();                        // ['step' => ..., 'tick' => ...] or null when the work is done
$bar = $loading->fraction();                     // monotone; every line weighs the same
$loading->finished();                            // work done and minSeconds over
```

Do one piece of `next()` per frame shown, so the frame between pieces is part of the work and cold first frames are paid behind the screen. `labels()` and `currentLine()` give the list for the screen. Steps, labels and drawing are the game's.

## Compiling Shader Programs

Material programs are compiled behind the engine splash by default (`EngineConfig::$compileShadersOnSplash = true`); the splash counts the programs while they compile (v0.104). A game with its own loading screen can take that over (v0.150):

```php
$config = new EngineConfig(compileShadersOnSplash: false);

// after the materials are registered
$engine->deferProgramRefresh(true);                       // 3D frames draw nothing until the warm is done
foreach ($engine->warmMaterialPrograms(surfaceCut: true) as $step) {
    paint($step->label(), $step->fraction());             // one program per step; window events are pumped between steps
    // ... present a boot-screen frame here ...
}
$engine->deferProgramRefresh(false);
```

`warmMaterialPrograms()` is a generator (one step per program, `surfaceCut: true` also builds the programs of a running surface cut, v0.148). It yields nothing on a headless engine or without the vio 3D renderer. While `deferProgramRefresh(true)` is set, the 3D renderer draws nothing; set it back to false when the warm has finished, or the first 3D frame compiles everything in one blocking frame. First-launch calibration draws real frames while programs are deferred (v0.150.1).

## Warm Rendering

`Engine::warmRender(callable $renderFn)` runs a render callback into a private off-screen target that is never presented, to pre-rasterise glyph atlases and textures behind the splash so the first real frame does not stutter. It warms the 2D side only; there is no engine call that warms a game's lazily compiled 3D programs other than `warmMaterialPrograms()` above.

## Keeping the Window Answering

A desktop system marks a window as not responding when its message queue is not served for a few seconds, which a large world build does easily. Long loops call `PHPolygon\Runtime\Heartbeat::beat()` (v0.149): it is throttled to the interval the engine installed (0.1 s), so calling it per item is fine, and it does nothing in headless runs, tests and worker threads. The engine beats for every declared entity and registered mesh by itself (v0.149.1).

## Pre-bake Hooks

Pre-bake work that runs in the build rather than at start-up reports through `PrebakeProgress` and runs workers through `PrebakePool`; see [Building & Distribution](/guide/building#pre-bake-progress-and-worker-pool).
