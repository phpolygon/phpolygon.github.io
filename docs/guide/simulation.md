# Simulation Building Blocks

Small, headless classes in `PHPolygon\Simulation` for games that run rules on an in-game calendar and on limited supplies. They know no consumers and no content; the game decides what a tick or a power cut means.

## Game Clock

`GameClock` (v0.127) counts game time as whole ticks of a fixed length in game minutes. Speed, pause and resume change how many ticks become due, never what a tick means, so simulation results do not depend on the speed.

```php
use PHPolygon\Simulation\GameClock;

$clock = new GameClock(minutesPerTick: 10, ticksPerSecond: 1.0, maxTicksPerAdvance: 240);

// running game, once per frame
$due = $clock->advance($dt);          // number of ticks that became due (capped at maxTicksPerAdvance; the rest is dropped)
for ($i = 0; $i < $due; $i++) {
    runRules($clock);                 // the game's rules, once per tick
    $clock->step();                   // advance the calendar by one tick
}

// headless runs and tests call step() only
$clock->pause();
$clock->setSpeed(4.0);
$clock->day();                        // from 0
$clock->hourOfDay();
$clock->toArray();                    // saves; restore() takes it back
```

`minutesPerTick` must divide a day. Also available: `minuteOfDay()`, `isFirstTickOfDay()` and `isLastTickOfDay()`. Not to be confused with `PHPolygon\Runtime\Clock`, which is wall-clock time.

## Supply Circuits

`SupplyCircuit` (v0.127) models a supply (power, water, cooling) with a base capacity plus up to `maxModules` modules. Demand above the capacity trips the circuit for `outageTicks` ticks.

```php
use PHPolygon\Simulation\SupplyCircuit;
use PHPolygon\Simulation\SupplyFailover;

$grid = new SupplyCircuit(baseCapacity: 100.0, moduleCapacity: 25.0, maxModules: 4, outageTicks: 3);

$supplied = $grid->draw($demand);     // one tick of demand; false while tripped
$grid->fail(5);                       // a defect from outside (counted by faults(), not trips())
$grid->capacity();
$grid->trips();
$grid->remainingOutage();
```

For circuits that back each other up, call `SupplyFailover::draw($circuits, $demands)` once per tick instead of `draw()` on each. A circuit that is down hands its load to the working circuit with the most spare capacity, without checking for room, so a takeover can trip the receiver (a cascade). The circuits involved are then locked out until their outage ends, so a recovering circuit does not trip again on the same takeover. The returned `SupplyOutcome` names the supplying circuit per load and the cascaded circuits. Both classes offer `toArray()` and `restore()` for saves.

## Content Packs and DLC Ownership

Add-ons ship apart from the game (v0.140). `Content\ContentPacks::discover($root)` reads every `<root>/<id>/pack.json` (`{"id": "<folder name>", "steamAppId": <int, optional>, ...}`) into `ContentPack` objects; a broken pack is reported to the callback and left out. `ContentPacks::directory($projectRoot)` is `dlc/` next to the binary in a packaged game and under the project root otherwise. `ContentPack::path()` refuses paths that leave the pack, and the build never stages `dlc/` into the PHAR.

Having a pack on disk is not owning it: `Platform\SteamSession::isDlcInstalled($appId)` answers false without Steam. Take the app id from the game's own code, not from the manifest on the player's disk.
