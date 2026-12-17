# What's New

This page lists what changed for game code since the site was last revised (engine v0.103) up to **v0.173**, grouped by theme. Below it, the older list from v0.68 to v0.103 stays as it was. Each entry names the release that brought it and links to the guide where there is one; the rest is documented in the class docblocks and in the engine's `CLAUDE.md`. The release is the first one that contains the change.

## Removed and Breaking

| Before | Now | Since |
|---|---|---|
| php-glfw and php-vulkan as fallbacks: `OpenGLRenderer3D`, `VulkanRenderer3D`, the NanoVG `Renderer2D`, both GLFW audio backends, `GlCapabilities`, `Engine::glFeatureTier()`, the `$noApi` argument of `Window` | php-vio is the only window, input, audio and rendering backend. A windowed engine without the vio extension fails at start-up with a message that names it; build configs default to the `vio` extension. `EngineConfig::$useNative3D` and `$renderBackend3D` are still accepted, but a value that asked for a removed renderer is logged and ignored. PHPStan configs that scan `stubs/glfw.stub.php` must drop that entry | v0.153 |
| `macos-x86_64` (Intel Macs) as a build target | Removed. The name is an unknown target; `macos` is a shorthand for `macos-arm64`, and the Docker harness stops when `platforms.macos.architectures` lists `x86_64`. The Steam macOS depot key stays `macos-universal` but holds the Apple Silicon bundle | v0.151 |
| `PHPolygon\Character\DNA`, `CharacterMeshBuilder`, `CharacterDnaComponent`, `SkullMesh` | Removed. Figures are built from the shared part kit: [Humanoid Figures](/guide/characters) | v0.144 |
| `MeshRenderer::$batchTransparent` | Removed (runs of transparent panes can be batched with the opt-in `Renderer3DSystem::$batchTransparentRuns`, since v0.109) | v0.129 |
| Menu kit: `MenuCommand` and `MenuEventKind` without `Secondary`, a new `MenuInput` per frame, untranslated item texts | `Secondary` cases were added; a `MenuInput` must be kept across frames (it latches inputs that are held when the stack changes); texts passed to menu items and dialogs are translated through the `$translate` closure | v0.133 |

## Start-up, Loading and Runtime

See [Loading and Warm-up](/guide/loading-and-warmup).

- **Warm-up tasks** behind the splash (`Engine::addWarmupTask()`, `Runtime\Warmup\WarmupTask`, `WarmupRunner`, `EngineConfig::$warmupEnabled`, `$warmupFrameBudget`, `$warmupLabelResolver`; `PHPOLYGON_WARMUP=0`) (v0.110).
- **Splash that counts shader programs** while they compile (v0.104); **no grid programs behind the splash** under a small point-light budget (v0.120).
- **Own loading screen for shaders**: `EngineConfig::$compileShadersOnSplash`, `Engine::warmMaterialPrograms()`, `Engine::deferProgramRefresh()` (v0.148, v0.150); first-launch calibration draws real frames while programs are deferred (v0.150.1).
- **`Runtime\Heartbeat`**: long world builds keep the window answering (v0.149).
- **`AudioManager::warm()`** opens clips ahead on php-vio, and `StemPlayer::preload()` uses it (v0.109); a clip a backend cannot open stays silent instead of ending the game (v0.121).
- **Frame spike recorder**: a hard floor for frame spikes and a whole-frame interval API (v0.109); see [Performance Profiling](/guide/profiling#frame-spike-recorder).
- **Engine log** (`PHPolygon\Log\Log`, `game.log`): every system, event and interaction, threaded writer, crash safety (v0.104); see [Performance Profiling](/guide/profiling#engine-log).
- **Configurable studio splash** (`Branding\CodeStreamStudioSplash` with `StudioSplashStyle` presets) (v0.131).
- **Visibility and activity tiers** (v0.104): `VisibilityService` and `SpatialIndex` for entity culling, one cull spot with shadow-only casters and a fog cap, activity tiers and regions, and a far-simulation subsystem that runs in a thread (`ThreadScheduler` hardened against dead and stalled workers). `Transform3DSystem` stops walking the whole pool every tick.
- **World streaming** (v0.129): packed mesh hand-off (`PackedMeshData`), `AsyncJobPool`, per-cell instance buffers, `CellColliderGrid` and `CellStreamer`, static chunks.
- **Game clock and supply circuits** (v0.127), **content packs and Steam DLC ownership** (v0.140): see [Simulation](/guide/simulation).

## Build and Distribution

See [Building & Distribution](/guide/building).

- `VARIANT=both` builds the steam and the base pass in one Docker run (v0.105); a cached runtime is used only while the release still publishes it (v0.121); a derived build type PHAR no longer comes out with unreadable entries (v0.107.1).
- `platforms.macos.architectures` lets a game ship macOS arm64 only (v0.147); the launcher and its `launch.log` stay in arm64-only bundles (v0.147.1). Since v0.151 arm64 is the only macOS target.
- **Pre-bake helpers** `PrebakeProgress` and `PrebakePool` with `PrebakeTask` and `PrebakeTaskResult` (documented now; they exist since v0.68): [Pre-bake progress and worker pool](/guide/building#pre-bake-progress-and-worker-pool).

## Characters

See [Humanoid Figures](/guide/characters).

- **Shared part kit** (v0.144): `HumanoidSpec`, `HumanoidKit`, `HumanoidLayout`, `FigureStance`, `HumanoidGait`, `HumanoidWalker` with `HumanoidWalkSystem`, `FigureFacing`, a first-person body (`FirstPersonBodyBuilder`, `FirstPersonBodySystem`), `KitBaker` for editable part assets, `SocketContract` and `Testing\FigurePreview`. It replaces the DNA system.
- **Planted-foot gait** with foot inverse kinematics (v0.145).
- **Push, pull and carry poses** (`HumanoidHaul`, v0.154), **`HaulLink`** to attach hauling figures to carriers (v0.155), **`HaulerBrain`** work cycles with rests and paired breaks (v0.162).
- **Idle look-around and conversations** (`IdleLook`, `Conversation`, groups that walk up, v0.156 and v0.157), **settling after a stride** (v0.157), **`SocialRig`** without a `PosePlayer` (v0.157), **`CurrentTransform`** (the current world matrix of an entity before `Transform3DSystem` ran, v0.157).
- Skinning, look-at and blink, packed character meshes (v0.129); `SkinnedMeshRenderer` with skinned LODs (v0.135).

## Motion and World Systems

See [World Motion](/guide/world-motion).

- **Staged scenes** that change with the game's progress (v0.123) and keep machines running after their repair (v0.125); **grid replays** on a staged machine (v0.166); **planted beds that grow** (v0.165).
- **Signal machines from scene content** and rewinding of switched-off tracks (v0.128).
- **Roller shutters** (v0.152) and **portcullises** (v0.161), with configurable triggers and obstruction rules including crushing.
- **Route followers and transports** that wait for what is in the way (v0.154, v0.155, v0.156), **overhead cranes** (v0.168), **stacks of containers, pallets and crates** (v0.167), **grazing herds** (v0.167), **progress boards** (v0.159).
- **Game kit** (v0.124): composed part meshes, cell roofs, `PlaneGrid`, instance batching, `Stepper` and `Callout` widgets, a frame-budgeted runner (`FrameBudgetRunner`).
- **Shooter and navigation** (v0.126, v0.127): command intent, line of sight, weapon malfunctions, melee, a walkability grid with A*, and perception of opponents by sight, proximity, damage and noise.

## Cameras and Timelines

See [Cameras and Timelines](/guide/camera-and-timeline): `CameraFlight` and `CameraFlightPlayer` (v0.112), `OrbitCamera` with `CameraPointerControl` (v0.122), `CameraFlightChain` and `Timeline\BeatSchedule` (v0.169).

## Water and Weather

See [Water and Weather](/guide/water-and-weather).

- **Shore foam bands carry their grain and break-up with them** (v0.170); **tunable shore foam** with swash period, grain, break-up and edge strength, and `waterShoreFoamPhased()` with integrated phases (v0.171).
- **Soft coast edges** (`CoastTexture::shapeDepth()`, `featherCoverage()`) and smooth zone borders on heightfield ground (v0.158).
- **Rain and snow can carry wind**: `Wind::$rainWind`, `$snowWind` (v0.172).
- **The game can drive the wave state**: `Renderer3DSystem::setWaveState()`, `setWaveInertia()`, `setWaveClockFollowsAnimation()` (v0.173).
- `Weather::lightDarkness()` (v0.115); `SetSkyColors` reaches the reflection fallback (v0.161.1); reflective water is left out of the planar reflection pass (v0.168.1).

## Procedural Geometry

See [Procedural Geometry](/guide/geometry).

- **`MeshSetCache`**, an exact disk cache for procedural mesh sets, and a shareable `GroundMemo` (v0.109); tree fingerprints that survive a moved install (v0.109).
- **`ConformingSurfaceSet::abut()`** with `$minWidth` and `$closeWedge` (v0.110, v0.111).
- **`HeightfieldGround`** with holes and zones (v0.114); `CircularHole`, `RectCut`, masked height fields, flat blocks, best-fit diagonals, `LatticeCodec` (v0.116); smooth zone borders (v0.158, fixed in v0.166.1).
- **`HullLoftMesh`** and `HullStation` for ship hulls (v0.113); `MeshAccumulator`, `PlanarFrame`, `PrismClip`, `EllipsoidShell` and `DiscMesh` for faceted solids (v0.108).
- Seamless procedural hand, `TubeLoftMesh`, distance-field surfaces (`Implicit\*`) and `MeshDecimator` (v0.141); UV unwrap and outline-packed `ChartAtlas` (v0.138); `PolygonExtrude`, `WallWithOpenings`, `RoundMesh`, `MetricMesh` and further hard-surface helpers (v0.129).

## Rendering and Materials

See [Visual Quality](/guide/visual-quality#later-additions-v0-104-to-v0-173).

- `ShaderQuality::Lite`, a lit tier between Full and Unlit (v0.119); a per-kind local light budget (v0.120); several shadowed point lights from one layered depth target, `GraphicsSettings::$pointShadowLights` (v0.115).
- Surface patterns in metres along the object's axes (v0.152); **surface variation** (v0.160, v0.164); **emission flicker** that honours reduced motion and the flash limit (v0.163); `Material::withFadeBand()` (v0.142).
- Material maps (ORM, emission, detail normal) (v0.135); opt-in sRGB material textures (v0.137); clean screen-space contact shadows (v0.139); a better SSAO rotation noise (v0.118).
- Sun shadow cascades with a configurable layout (`GraphicsSettings::$shadowCascades`), planar mirrors (`PlanarMirror`, `MeshRenderer::$hiddenFromMainCamera`) and persistent instance buffers (guarded when the loaded php-vio lacks them) (v0.129); see [Systems](/api/systems) and [Components](/api/components).
- Opt-in batching of runs of identical transparent panes after the sort (`Renderer3DSystem::$batchTransparentRuns`, v0.109); automatic per-batch culling bounds for instanced draws (v0.104); CPU submit cost of the 3D renderer cut (v0.143).
- Shader snippets: sampler slots follow the context's texture units and keep off the units the renderer fixes (v0.168 to v0.169.1); `SetSkyColors` fix (v0.161.1).

## Physics

- A persistent box-collider index, packed mesh-collider BVHs with lazy builds, and a segment query through the index; scene declarations are released as they are materialised (v0.117, v0.118). See [Physics](/guide/physics#box-collider-index-and-packed-bvh).
- `OrientedBox` survives a box scaled to zero along an axis (v0.118.1).

## UI and Input

See [UI System](/guide/ui).

- **Dropdown lists scroll by keyboard and scrollbar**, not only by the wheel (v0.155).
- **Menu kit** (`PHPolygon\UI\Menu`, v0.132, v0.133), **button variants** and role colours (v0.130), **overflow menu** (v0.134), `QualityPreset` (low, medium, high over `GraphicsSettings`, v0.133).
- **Keyboard focus and screen reader bridge** for widget trees, announcements and layers (v0.106, v0.107); key bindings with modifiers such as Shift+Tab (v0.106).
- **Text size** for `UIContext` and `WidgetTree` (v0.107); **per-em glyph size** `EngineConfig::$fontEmSize` (v0.136); `ScaledRenderer2D` uses the `ForwardsEffects` trait (v0.106).
- Test doubles `RecordingAccessibilitySink` and `ScriptedInput` in `PHPolygon\Testing` (v0.107).

## Earlier: v0.68 to v0.103
### Changed Names (v0.68 to v0.103)

| Before | Now | Since |
|---|---|---|
| `PHPolygon\Runtime\VioWindow` | `PHPolygon\Runtime\VioMainWindow` (php-vio 2.41 has a global `\VioWindow` class of its own). The old name still loads as a deprecated alias. | v0.98 |
| Standalone Metal renderer | Retired; php-vio's Metal backend is the macOS path, through `VioRenderer3D` | - |

### Graphics Settings

See [Graphics Settings](/guide/graphics-settings) for the reference.

- **Accessibility options** (v0.96 - v0.97): colour vision correction, reduced world saturation, contrast mode, reduced motion, flash limit, night boost, comfort vignette and focus dim, in `AccessibilitySettings`.
- **Hardware paths** (v0.101): ray-traced sun shadows, reflections, probe update and GI; a mesh-shader path for instanced batches with Hi-Z occlusion culling; bindless materials; depth prepass; material and foveated shading rates. All off by default and reported by `GraphicsCapabilities`.
- **Froxel fog**, **micro-shadows**, **screen-space subsurface scattering**, **screen-space radiosity**, **baked light from the SDF**, **temporal SSAO**, **sky cloud cache** as settings (v0.101).
- **GPU choice** in the settings (`GraphicsSettings::$gpu`, `GpuAdapters`) (v0.101).
- **Tour benchmark** (`TourBenchmark`): tunes the settings on a route through the game's own world (v0.101).
- **HDR10 output** through php-vio's HDR composite (v0.85).
- **SSAO, SSR and SDF-AO on Vulkan and Metal** (v0.95).

### Rendering

- **Lights**: spot light shadows, point light shadows, rectangular area lights (`RectAreaLight`), emissive area lights (`EmissiveAreaLight`), a world light grid that lifts the eight point light limit (v0.101); visible light cones for spot lights (`LightCone`, v0.102).
- **Image chain** (v0.101): `SetImageLook` with an `ImageLook` - tonemapper choice, colour grade and LUTs, auto exposure, bloom chain, finishing.
- **Fullscreen pass chain** for a game's own post effects (`FullscreenPassRegistry`), an **effect register**, uniforms and samplers for game shader snippets (`SetShaderParameter`, `SetShaderTexture`), material and instance parameters without new material ids, mesh-shader program variants (v0.93).
- **Custom fragment effects among 2D draws** (`Effect2DRegistry`, v0.94) and **SDF fonts** in the 2D renderer (`VioRenderer2D::loadSdfFont()`, v0.101).
- **Sky and weather** (v0.101): physical sky, aurora, moon phases, milky way, lightning inside the cloud volume, rain streaks, wet ground with puddles and rain rings, rainbow, snow drifts, sandstorm, season colour grade for vegetation, wind-blown leaves.
- **Fog** (v0.86, v0.101): volumetric fog that respects shadows, height fog and local fog volumes (`HeightFog`, `FogVolume`), lamp halos, sun shafts, heat haze (`HeatSource`).
- **Surfaces** (v0.101): tangent-space normal maps, splatted ground with height blend, mesh decals and decal volumes (`DecalVolume`), weathering in aging zones (`AgingVolume`), glass with Fresnel edges, lit windows with interiors, marble / sandstone / roof tiles / cobblestones, `Material::withWetness()`.
- **Water** (v0.101): water shading library, baked coast distance (`CoastField`, v0.91), wakes and ripples (`WaterDisturber`), spectral ocean.
- **Reflections** (v0.101): local reflection probes, planar reflection, calmer SSR.
- **Level of detail** (v0.101): impostor atlas, HLOD building blocks (`HlodBuilder`), GPU instance culling, LOD cross-fade.
- **Figures** (v0.101): strand hair, fur shells, rim light and hair shine materials.
- **Transparency** without depth writes and a global transparent sort (v0.76); `Color::srgb()` for sRGB hex colours (v0.74).
- **Text fixed on surfaces**: `SurfaceText`, `TextPlate`, live language switch (v0.87); glowing letters (v0.103).
- **Particles**: stretched and world-aligned particles, radial spawn shapes, active distance (v0.79).

### World Building

- **Layout sockets** (`Opening`, `MountPoint`, `MountLine`, `Zone`) so independently built level parts fit together (v0.75), and **`SceneFrame`** to place a group of declarations at an angle (v0.101). See [Scenes](/guide/scenes#layout-sockets).
- **Vegetation** (v0.82 - v0.88): a plant family generator with growth stages and LODs (`PlantGenerator`), instanced foliage with colliders (`FoliageInstances`, `FoliageInstanceSystem`), two-sided foliage lighting and foliage wind.
- **Grass blades** near the camera with quality levels (`GrassField`, `GrassSystem`, `GraphicsSettings::$grassQuality`, v0.83).
- **Ground-following surfaces** from distance fields - paths, plazas, borders, inlays (`ConformingSurfaceSet`, v0.84).
- **`EllipseLoftMesh`** - loft through elliptical cross-sections (v0.73).
- **Signal motion** (`Signals`, `SignalTrack`, `SignalSpin`, `SignalSwitch`, `SignalMotionSystem`): channels drive conveyor tracks, spins and switches (v0.101).
- **Navigation agents** follow NavMesh paths and authored waypoints (`NavMeshAgent`, `NavigationSystem`, v0.101).
- **Pose clips**: a forward-kinematics clip player for figures built from parts (`PosePlayer`, `PosePlayerSystem`, v0.101).

### Physics

- `stepHeight` on every collider, solid oriented boxes, true capsule-triangle contacts (v0.87).
- `CharacterController3D::$groundEntityId` and `GroundProbe` tell what a character stands on (v0.87). See [Physics](/guide/physics#raycasts-and-line-of-sight).

### Audio

- **Spatial audio** (v0.77 - v0.78): 3D voices, listener, attenuation, Doppler, cones, live pitch and pan, pause; native in php-vio 2.36 and newer. See [Audio](/guide/audio#spatial-audio).
- **DSP** building blocks: biquad, comb / all-pass, reverb, envelope, loop crossfade (v0.77).
- **Footstep kit**: impact and grain synthesis, variants, cadence (v0.87).
- **Speech**: further synthesizers (VoxCPM2 v0.70, MOSS-TTS v0.71); cut the breath a synthesizer leaves behind the last word (v0.92).

### UI and Runtime

- **Wrapping buttons** that never truncate their label (`UIContext::wrapButton()`, v0.72).
- **Resolution-independent panels**: `UIScale`, `ScaledRenderer2D`, `ScaledInput` (v0.85). See [UI System](/guide/ui#resolution-independent-panels).
- Scroll position API, disclosure and definition rows in `UIContext` (v0.87).
- **Frame spike recorder**: an always-on hitch log with causes and session percentiles, and **GPU time per render pass** while a profiler is active (v0.87). See [Performance Profiling](/guide/profiling#frame-spike-recorder).
- **`LoadingSequence`** for a game's loading screen (v0.90).
- **Window icon** and **application icons** for Windows, macOS and Linux from one PNG in `build.json` (v0.99). See [Building](/guide/building#application-icon).

### Testing

- **`GameTestCase`**: base class for headless game tests against the emitted render commands. See [Headless & Testing](/guide/testing#_3d-scene-testing-with-gametestcase).
