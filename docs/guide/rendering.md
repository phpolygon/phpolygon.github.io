# Rendering

## Architecture

PHPolygon uses a layered rendering architecture with backend-agnostic command lists:

```
Game Code / Scene
      ↓  (builds)
RenderCommandList        ← pure PHP data, no GPU calls
      ↓  (executed by)
┌──────────────────┬──────────────────┬──────────────────┬──────────────────┐
│  VioRenderer3D   │ OpenGLRenderer3D │ VulkanRenderer3D │  NullRenderer3D  │
│   (primary)      │   (fallback)     │   (standalone)   │ (headless/tests) │
└──────────────────┴──────────────────┴──────────────────┴──────────────────┘
```

Game code never touches GPU APIs directly. The `Renderer3DSystem` collects `MeshRenderer` + `Transform3D` components and builds a `RenderCommandList` that the active backend executes.

## Render Interfaces

```
RenderContextInterface           ← base: beginFrame, endFrame, clear, setViewport
├── Renderer2DInterface          ← 2D backend (VioRenderer2D, or NanoVG Renderer2D as fallback)
└── Renderer3DInterface          ← 3D backend (VioRenderer3D, or OpenGL / Vulkan standalone)
```

::: info
The **2D renderer** is production-ready with VIO as the primary backend and NanoVG/OpenGL as fallback - [Code Tycoon](https://store.steampowered.com/app/4347780/Code_Tycoon/) (released on Steam) ships with it. The **3D renderer** runs through `VioRenderer3D` on every platform; [Code Rescue](https://store.steampowered.com/app/4852040/Code_Rescue/) is the first 3D game built on it.
:::

## 3D Render Backends

| Backend | Class | Status | Notes |
|---|---|---|---|
| Vio (hardware) | `VioRenderer3D` | **Production** | Primary 3D backend on every platform. php-vio dispatches to Metal (macOS), D3D11 / D3D12 (Windows), Vulkan or OpenGL; `vio_backend_name()` tells which |
| OpenGL | `OpenGLRenderer3D` | Fallback | via php-glfw when php-vio is unavailable. Context ladder GL 4.6 down to a GL 3.0 floor; GPU instancing and the post-process chain need GL 3.3 and degrade below it |
| Vulkan | `VulkanRenderer3D` | Standalone | via php-vulkan, when php-vio is not loaded or `EngineConfig::$useNative3D` opts in |
| Null | `NullRenderer3D` | Available | Headless/CI testing - stores commands for assertions |

The former standalone Metal renderer is retired: php-vio's own Metal backend is the macOS path, so
`renderBackend3D: 'metal'` lands in `VioRenderer3D`. Direct3D 11/12 are reached only through
php-vio.

**2D Renderers:**

| Backend | Class | Status | Notes |
|---|---|---|---|
| Vio (hardware) | `VioRenderer2D` | **Production** | Primary 2D backend via php-vio |
| NanoVG (OpenGL) | `Renderer2D` | **Production** | Fallback 2D backend via php-glfw |
| GD | `GdRenderer2D` | Available | Software renderer for visual regression tests |
| Null | `NullRenderer2D` | Available | Headless/CI testing |

All backends implement `Renderer3DInterface` / `Renderer2DInterface` and execute the same command lists. Game code is fully backend-agnostic.

### Metal vs OpenGL 2D Performance

Benchmarked on Apple M2 Pro (1280x720, VSync off). Measures draw + flush time only.

| Scenario | Metal | OpenGL | Delta |
|---|---|---|---|
| 500 rects | 192 us | 179 us | +7% |
| 200 rects + 200 rounded rects + 50 text | 323 us | 313 us | +3% |
| 1000 rects + 100 text | **301 us** | 374 us | **-20%** |

Metal is slightly slower on simple scenes but **20% faster on heavy scenes** with 1000+ draw calls. Tail latency (p95/p99) is **30-40% better** with Metal, meaning fewer frame time spikes.

On Intel Macs the difference is more dramatic because macOS translates OpenGL calls through a Metal compatibility layer – using Metal directly eliminates this overhead.

::: tip Backend Auto-Selection
The engine auto-detects available backends at startup:

```
if extension_loaded('vio') && !headless:
    → VioMainWindow, VioInput, VioRenderer2D, VioRenderer3D, VioTextureManager, VioAudioBackend
    → vio_create('auto') picks the platform's best backend (EngineConfig::$vioBackend overrides):
      Metal on macOS, D3D12 / D3D11 on Windows, Vulkan on Linux, OpenGL as fallback
else:
    → GLFW Window, GLFW Input, NanoVG Renderer2D
    → 3D backend from config: 'opengl' | 'vulkan' | 'null'
if headless:
    → NullWindow, NullRenderer2D, NullRenderer3D, NullTextureManager
```

When php-vio is available, it is always preferred for all rendering, input, and audio subsystems. The GLFW/NanoVG/OpenGL stack serves as a fallback when php-vio is not installed.
:::

## Fallback Font Chain

`VioRenderer2D` supports a per-glyph fallback font system for locales that need additional Unicode coverage (e.g. CJK, Hangul):

```php
// Register fallback fonts for a base font
$r2d->addFallbackFont('inter-semibold', 'noto-sans-sc');
$r2d->addFallbackFont('inter-semibold', 'noto-sans-kr');

// Pre-rasterise the glyph atlases of loaded fonts at commonly used sizes
// (one worker thread per atlas) to avoid stutter on first use
$r2d->warmFonts(['inter-semibold', 'noto-sans-sc'], [15.0, 26.0]);

// Remove all fallback registrations (e.g. when switching to a non-CJK locale)
$r2d->clearFallbackFonts();
```

The primary font renders first; fallback fonts then fill in any missing glyphs on a per-glyph basis. `measureText()` uses the full chain for width calculation. The Vio font atlas is 4096x4096 with multi-range Unicode support (Latin, Cyrillic, Greek, CJK, Hangul, Vietnamese).

The engine automatically loads **Noto Sans SC** and **Noto Sans KR** as fallback fonts from `resources/fonts/noto-sans-cjk/` when CJK locale support is needed. UIContext text rendering automatically benefits from any fallback fonts configured on the renderer.

## 3D Render Pipeline

The OpenGL backend uses a multi-pass system:

1. **Shadow pass**  - render depth from directional light's perspective (Cascade Shadow Maps when enabled)
2. **Opaque pass**  - draw all meshes with `alpha >= 1.0`
3. **Transparent pass**  - draw meshes with `alpha < 1.0` (sorted back-to-front by mesh sphere centre, not pivot)
4. **Skybox pass**  - cubemap background
5. **Post-process**  - TAA, color grading, vignette, FXAA (when enabled in GraphicsSettings)

::: tip Transparency Scope
Only `DrawMesh` draws produced by `Renderer3DSystem` are depth-sorted. `DrawMeshInstanced` batches (e.g. from `InstancedTerrainSystem`) cannot be per-instance sorted without defeating batching; transparent materials passed to instanced systems are rejected with a one-shot warning.
:::

## Render Commands

Commands are plain PHP value objects appended to the `RenderCommandList`:

| Command | Purpose |
|---|---|
| `SetCamera` | View + projection matrices |
| `SetAmbientLight` | Ambient color + intensity |
| `SetDirectionalLight` | Directional light (`VioRenderer3D` shades the first 4 per frame) |
| `AddPointLight` | Point light (`Renderer3DSystem` keeps the 8 nearest in view; `VioRenderer3D` takes up to 512 through its light grid where the backend supports it) |
| `AddSpotLight` / `AddRectLight` | Spot light with cone and penumbra / rectangular area light |
| `DrawMesh` | Single mesh draw |
| `DrawMeshInstanced` | GPU-instanced mesh (many copies, one draw call) |
| `SetSkybox` | Cubemap skybox |
| `SetFog` | Distance fog |
| `SetShader` | Override active shader for subsequent draws |
| `SetWaveAnimation` | Wave vertex animation (amplitude, frequency, phase) |
| `SetWind` | Global wind direction + intensity (drives cloth + foliage sway) |
| `SetSkyColors` | Sky gradient (sky color, horizon color) |
| `SetSnowCover` | Per-frame snow accumulation factor (0..1) |
| `SetGroundWetness` | Per-frame rain wetness factor (0..1) |
| `SetEnvironmentMap` | PBR environment map |
| `DrawOutline` | Screen-space outline around a mesh |
| `SetShaderParameter` / `SetShaderTexture` | Uniforms and samplers a game declared for its own shader snippets |
| `SetSkyAmbient` | Sky-driven diffuse ambient (zenith/horizon/ground colours weighted by surface normal) |
| `SetLightFalloff` | Physical (inverse-square) or smooth-window falloff for point/spot lights |
| `SetGrime` | Global grime amount for materials that opt in with `$grime > 0` |
| `SetPlanarMirror` | One planar mirror per frame (Vio backends only) |
| `DrawSkinnedMesh` | GPU-skinned mesh (vertex-storage bone blending) |

The full list with every parameter is in the [Render Commands reference](/api/render-commands).

## Materials

Materials define PBR surface properties plus four orthogonal extension sets: **carpaint** (clearcoat + flakes + IBL), **procedural normal patterns**, **procedural surface-wear patterns**, and **vertex-shader cloth**. Every extension defaults to off, so existing materials keep rendering identically.

```php
use PHPolygon\Rendering\Material;
use PHPolygon\Rendering\MaterialRegistry;
use PHPolygon\Rendering\Color;

// Plain PBR
MaterialRegistry::register('brick', new Material(
    albedo: new Color(0.7, 0.3, 0.2),
    roughness: 0.8,
    metallic: 0.0,
));

MaterialRegistry::register('chrome', new Material(
    albedo: new Color(0.9, 0.9, 0.9),
    roughness: 0.1,
    metallic: 1.0,
    useEnvironmentMap: true,  // sample IBL cubemap for reflection
));
```

### Carpaint

`Material::carpaint(...)` is the convenience factory for paint with a clearcoat lobe + metallic flake jitter + IBL reflection. Used by the `Car` prefab's default materials.

```php
MaterialRegistry::register('car_paint_red', Material::carpaint(
    new Color(0.85, 0.15, 0.15),
    metallic: 0.7,
    roughness: 0.30,
));
```

The `proc_mode = 10` carpaint shader path is auto-selected when the material id has the `car_paint_` prefix.

### Procedural Normal + Surface Patterns

Both pattern systems are evaluated in-shader from a string id - **no texture uploads, no external image files**. Tangent space is derived per-fragment via screen-space derivatives so meshes do not need to ship tangent buffers.

| Field | Pattern set |
|---|---|
| `normalPattern` | `bricks`, `bumps`, `orange_peel`, `hammered`, `hexagons`, `wood_grain`, `scratches`, `cracked`, `noise`, `skin`, `cobblestone`, `roof_tiles` (constants on `NormalPattern`) |
| `surfacePattern` | `worn_paint`, `rust`, `brushed_metal`, `polished_rings`, `skin`, `marble`, `sandstone` (constants on `SurfacePattern`) |

```php
MaterialRegistry::register('castle_wall', new Material(
    albedo: new Color(0.55, 0.50, 0.45),
    roughness: 0.85,
    normalPattern: 'bricks',
    normalScale: 4.0,
    surfacePattern: 'worn_paint',
    surfaceScale: 2.0,
    surfaceIntensity: 0.6,
));
```

### Wetness (SSR Surrogate)

`wetness` (0 = dry, 1 = soaked) is a forward-renderer stand-in for screen-space reflections. It reduces effective roughness, darkens albedo, and amplifies IBL on up-facing fragments so wet asphalt / polished floors read as reflective without a G-buffer ray-march pass.

```php
MaterialRegistry::register('asphalt_wet', new Material(
    albedo: new Color(0.15, 0.15, 0.16),
    roughness: 0.9,
    wetness: 0.7,
));
```

### Subsurface Scattering (Skin)

`Material::skin(...)` enables the subsurface-scattering path: a warm tint bleeds into the shadow boundary at the light terminator and on back-lit fragments, mimicking light wrapping through translucent tissue (ears, fingers, nose).

```php
MaterialRegistry::register('face', Material::skin(
    albedo: new Color(0.85, 0.65, 0.52),
    subsurfaceColor: new Color(1.0, 0.35, 0.25),  // blood-pink transmission tint
    subsurfaceStrength: 0.8,
    roughness: 0.55,
));
```

The shader gates the entire SSS path on `subsurfaceStrength > 0`, so any other material remains byte-identical to its pre-SSS output.

### Foliage

`Material::foliage(...)` configures two-sided lighting, subsurface light-through, foliage wind and leaf flutter in one call. `Material::bark(...)` applies foliage wind without flutter so bark and crown sway together.

```php
// Leaves / fronds
MaterialRegistry::register('oak_leaves', Material::foliage(
    albedo: new Color(0.22, 0.42, 0.18),
    flutter: 0.05,
    translucency: 0.35,
));

// Bark — same wind bend as the crown, no flutter
MaterialRegistry::register('oak_bark', Material::bark(
    albedo: new Color(0.28, 0.20, 0.14),
));
```

### Grass Blades

`Material::grass(...)` sets up grass-blade shading: a root-to-tip colour gradient, two-sided lighting, subsurface (light shining through tips), and bending with the global wind.

```php
MaterialRegistry::register('meadow_grass', Material::grass(
    base: new Color(0.18, 0.38, 0.14),
    tip: new Color(0.55, 0.72, 0.28),
    translucency: 0.3,
    bend: 0.3,
));
```

### Particle Puff

`Material::puff(...)` creates a billboard soft-particle material for smoke, steam or dust: matte, two-sided, translucent, with soft intersection against geometry.

```php
MaterialRegistry::register('smoke', Material::puff(
    albedo: new Color(0.5, 0.5, 0.5),
    alpha: 0.35,
    softness: 1.5,
));
```

### Vertex-Shader Cloth

`Material::cloth(...)` opts a material into procedural per-vertex sway. Anchor weight is derived from local Y over the mesh's AABB so the top stays still and the bottom swings - good enough for background-character trenchcoats, capes, banners, hanging cables. No CPU simulation, no extra render passes.

```php
use PHPolygon\Rendering\Command\SetWind;
use PHPolygon\Math\Vec3;

MaterialRegistry::register('coat_fabric', Material::cloth(
    new Color(0.20, 0.18, 0.22),
    strength: 0.10,
    frequency: 1.4,
));

// Drive global wind via the SetWind command, once per frame
$commandList->add(new SetWind(
    direction: new Vec3(0.0, 0.0, 1.0),
    intensity: 0.6,
));
```

The cloth animation runs in the vertex stage; its formula is kept identical between the OpenGL and Vio shader sources (locked by `ClothShaderConsistencyTest`). Real physical cloth (Bullet SoftBody / GPU compute solver) is documented in [`docs/rfcs/compute-pipeline.md`](https://github.com/phpolygon/phpolygon/blob/main/docs/rfcs/compute-pipeline.md).

## Material Mutators

`Material` is a readonly value object. All `with*()` methods return a modified copy:

| Method | Description |
|---|---|
| `withEmission(Color)` | Change emission (e.g. a glow that fades in at night) |
| `withAlbedoTexture(?string, ?Color)` | Add or replace the albedo texture; null removes it |
| `withNormalTexture(?string)` | Tangent-space normal map texture; null removes it |
| `withShader(string)` | Draw with a different shader |
| `withWetness(float)` | Darken albedo, lower roughness, amplify IBL (0 = dry, 1 = soaked) |
| `withFoliage(float $flutter, float $translucency)` | Add two-sided + foliage wind to any material |
| `withWeathering(float)` | How much the surface responds to `AgingVolume` (0 = never, 1 = full) |
| `withGrime(float)` | Opt into the global `SetGrime` aging amount |
| `withParams(array)` | Merge custom shader parameters by name |
| `withReactive(float)` | Anti-ghosting strength for temporal AA on scrolling-content surfaces |
| `withTextureFilter(?float $mipBias, ?int $anisotropy)` | Sharpen/anisotropy override for the albedo texture |
| `withBodyWave(?BodyWave)` | Travelling wave through the mesh (fish, kelp); null removes it |
| `withFadeDistance(float $start, float $end)` | Dither-dissolve beyond this camera distance |
| `withFadeInDistance(float $start, float $end)` | Dither-appear below this distance (LOD cross-fade) |
| `withWindowGrid(...)` | Tune the lit-window cell grid |
| `withWindowRoom(bool)` | Interior mapping behind window cells |
| `withWindowVaryId(int)` | Per-draw window variation seeded by an instance id |
| `withGlassReflection(float)` | Environment reflection strength for glass panes |
| `withAlphaHash(bool)` | Dithered alpha cutout for temporal AA (hair cards, lashes) |
| `withEmissionByTextureAlpha(bool)` | Emission only where the albedo texture is opaque |

## Advanced Material Properties

A selection of lesser-used properties for special effects:

| Property | Type | Purpose |
|---|---|---|
| `twoSided` | `bool` | Light opaque surfaces from both sides (leaves, flags, tarps) |
| `cavity` | `float 0..1` | Darken creases of the procedural normal pattern (mortar, cracks) |
| `parallaxDepth` | `float` | Parallax occlusion mapping depth in world units; needs `normalPattern` and UVs |
| `glass` | `float 0..1` | Fresnel glass look on transparent surfaces; grazing angles turn opaque and mirror-like |
| `glassDirt` | `float 0..1` | Dust smudges and dried rain runs on the glass surface |
| `glassReflection` | `float 0..1` | Environment reflected in a glass pane |
| `refraction` | `float 0..1` | Transparent surface bends what lies behind it (glass, water tank) |
| `frost` | `float 0..1` | Frosted glass — blurs refracted content |
| `neonTube` | `bool` | Hot-white emissive core that fades toward the rim |
| `sheen` | `float 0..1` | Soft cloth fuzz at grazing angles |
| `brushed` | `float 0..1` | Stretched highlight along the surface's horizontal (brushed metal) |
| `glitter` | `float 0..1` | Tiny crystals that flash in sunlight (sand, granite, snow) |
| `rimLight` | `float 0..1` | Soft sky-light rim around silhouettes (separates figures from background) |
| `hairShine` | `float 0..1` | Kajiya-Kay highlight ring across hair strands |
| `alphaCutoff` | `float` | Pixels below this alpha are cut (leaves, fences, impostors) |
| `alphaHash` | `bool` | Dithered version of `alphaCutoff` for smoother edges under TAA |
| `softParticle` | `float` | Soft-particle fade radius in metres for billboard particles |
| `triplanar` | `float` | Triplanar texture projection (tiles/m) for meshes with stretched UVs |
| `weathering` | `float 0..1` | AgingVolume susceptibility |
| `instanceTint` | `float 0..1` | Per-instance random brightness/warmth variation (crowd, trees, crates) |
| `shadowDapple` | `float 0..1` | Sun shadow breaks into drifting leaf-gap spots for tree crowns |
| `furLength` | `float` | Fur shells grow this many metres out of the surface |
| `hair` | `bool` | Strand hair: normals are strand directions, shaded as thin cylinders facing the camera |
| `reactive` | `float 0..1` | Anti-ghosting for temporal AA/upscalers on scrolling-content surfaces (screens, signs) |

## GPU Instancing

When the same mesh appears multiple times, use `DrawMeshInstanced` for a single GPU draw call:

```php
$matrices = [];
foreach ($buildingPositions as $pos) {
    $matrices[] = Mat4::translation($pos->x, $pos->y, $pos->z);
}
$commandList->add(new DrawMeshInstanced('building', 'brick', $matrices, isStatic: true));
```

The `isStatic` flag caches the matrix buffer across frames for maximum performance.

For repeating static meshes that are ordinary entities, set `MeshRenderer::$batchable`: after culling, `Renderer3DSystem` merges what is left of one mesh + material into a single `DrawMeshInstanced`. Entities that moved, transparent materials and single survivors keep their own `DrawMesh`.

## Material Presets

PHPolygon ships with built-in material presets for common surface types:

| Class | Materials |
|---|---|
| `WoodMaterials` | Wood texture variants |
| `MetalMaterials` | Metal texture variants |
| `FabricMaterials` | Fabric texture variants |
| `ThatchMaterials` | Thatch texture variants |

## Procedural Sky

The engine includes `ProceduralSky` for skybox generation without external textures (gradient, sun, stars). Use with `ProceduralCubemap` and `CubemapRegistry` for PBR environment lighting.

## Shadow Mapping

`ShadowMapRenderer` provides depth-only shadow passes from directional lights. `CloudShadowRenderer` adds cloud shadow projection.
