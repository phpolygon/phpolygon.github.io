# Procedural Geometry

PHPolygon does not use external 3D model files. All geometry is generated programmatically in PHP. This is a core design principle, not a limitation.

## Primitives

```php
use PHPolygon\Geometry\BoxMesh;
use PHPolygon\Geometry\CylinderMesh;
use PHPolygon\Geometry\SphereMesh;
use PHPolygon\Geometry\PlaneMesh;
use PHPolygon\Geometry\WedgeMesh;
use PHPolygon\Geometry\MeshRegistry;

MeshRegistry::register('box_1x1x1', BoxMesh::generate(1.0, 1.0, 1.0));
MeshRegistry::register('cylinder', CylinderMesh::generate(radius: 1.0, height: 2.0, segments: 16));
MeshRegistry::register('sphere', SphereMesh::generate(radius: 1.0, stacks: 12, slices: 16));
MeshRegistry::register('plane', PlaneMesh::generate(10.0, 10.0));
MeshRegistry::register('wedge', WedgeMesh::generate(peakZ: 1.5));
```


## Composite Generators

Beyond primitives, PHPolygon ships generators that build complex shapes from compact descriptors:

| Generator | Input | Output |
|---|---|---|
| `LatheMesh::generate(Vec2[] $profile, int $segments)` | 2D profile (radius, height) | Solid of revolution around Y (mugs, vases, columns, tires) |
| `SweepMesh::generate(Vec2[] $crossSection, Vec3[] $path)` | 2D cross-section + 3D path | Cross-section swept along path (handles, exhaust pipes, cables) |
| `SpokedRimMesh::generate(...)` | Rim radius, spokes count, tire dimensions | Parametric car wheel rim |
| `CarBodyMesh::generate(...)` | Length, width, height, profile | Parametric car silhouette extrusion |

```php
use PHPolygon\Geometry\LatheMesh;
use PHPolygon\Geometry\SweepMesh;
use PHPolygon\Math\Vec2;
use PHPolygon\Math\Vec3;

// Coffee mug body via lathe
$bodyProfile = [
    new Vec2(0.40, 0.00), new Vec2(0.40, 1.00),
    new Vec2(0.36, 1.00), new Vec2(0.36, 0.06), new Vec2(0.00, 0.06),
];
$body = LatheMesh::generate($bodyProfile, segments: 48);

// Mug handle via sweep
$handlePath = [
    new Vec3(0.40, 0.85, 0.0), new Vec3(0.68, 0.55, 0.0),
    new Vec3(0.40, 0.25, 0.0),
];
$handle = SweepMesh::tube(radius: 0.045, sides: 12, path: $handlePath, capEnds: true);

return MeshData::merge($body, $handle);
```

Run `bin/preview-mesh examples/meshes/mug.php` to inspect any MeshData-returning script in a viewer window.

## SVG-to-PHP Pipeline

For 2D silhouettes that should be authored in a vector editor (cars, icons, signage), `bin/svg2mesh` turns SVG outlines into committable PHP mesh classes. The pipeline runs once at authoring time; runtime sees only a fast static `Generated/<Name>Mesh::generate(): MeshData` call - no SVG parser, no XML, no surprises.

```
.svg  ->  SvgOutlineParser  ->  2D outlines (Y-up, normalised)
      ->  MeshExtruder      ->  3D MeshData (linear extrusion)
      ->  MeshRevolver      ->  3D MeshData (lathe / revolve about Y)
      ->  MeshSerializer    ->  .json intermediate (committable, diffable)
      ->  PhpMeshGenerator  ->  src/Geometry/Generated/<Name>Mesh.php
```

```bash
# Extrude an SVG outline into a 3D mesh class
bin/svg2mesh assets/svg/cars/openmoji_car.svg OpenmojiCarMesh --depth=0.4

# Revolve an SVG profile around the Y axis (tire, vase, etc.)
bin/svg2mesh assets/svg/details/tire_profile.svg TireMesh --revolve --segments=32

# Output goes to src/Geometry/Generated/<Name>Mesh.php
```

Both the generated `.php` and an `.json` sidecar are committed alongside each other; the JSON is the diffable intermediate that lets PR reviewers reason about geometry changes.

This is the canonical PHPolygon approach: geometry lives in PHP code, gets diffed in PRs, and re-builds with a single command if the source SVG changes. There is **no runtime model-file loader** - the engine only ever draws PHP-side `MeshData`.

::: tip Importing an external mesh
When procedural authoring isn't the fastest route, the [editor](/guide/editor) can import an `.obj`/`.stl`/`.gltf`/`.glb` file (e.g. modelled in Blender) and **bake it once** into a raw `MeshData` asset under `assets/meshes/`. This is a one-time conversion, not a runtime dependency: the baked mesh behaves exactly like a procedurally generated one, and no model file ships with the game.
:::

## MeshData

All generators return a `MeshData` value object:

```php
class MeshData
{
    public array $vertices;    // flat float array [x,y,z, x,y,z, ...]
    public array $normals;     // flat float array [nx,ny,nz, ...]
    public array $uvs;         // flat float array [u,v, u,v, ...]
    public array $indices;     // flat int array [i0,i1,i2, ...]
    public ?array $tangents;   // optional [tx,ty,tz,handedness, ...] for normal-mapped materials
}
```

The backend uploads `MeshData` to the GPU once. Meshes are referenced by string ID in draw commands.

### Combining Meshes

Use `MeshData::merge(...$meshes)` to concatenate any number of meshes into a single buffer. Indices are auto-offset; tangents are preserved iff every input has them (mixing tangent-aware + tangent-less verts would silently desync the TBN basis - dropping is the safe default).

```php
$composite = MeshData::merge($body, $handle, $lid);
```

### Tangents for Normal Mapping

Materials with `normalPattern !== null` (procedural bump maps) work without per-mesh tangents because they derive tangent space per-fragment via screen-space derivatives. For materials that need a true mesh tangent buffer:

```php
$mesh = BoxMesh::generate(2.0, 1.0, 1.5)->withComputedTangents();
// $mesh->tangents is now populated with vec4 (xyz + handedness) per vertex
```

`computeTangents()` uses an averaged-per-vertex mikkT-style calculation with stable Gram-Schmidt orthonormalisation and a normal-derived fallback for degenerate UVs (no NaN ever leaks through).

## Instancing

When the same mesh appears many times, use `DrawMeshInstanced` for a single GPU draw call:

```php
// 20 buildings  - one draw call
foreach ($this->buildingLayout() as $i => $pos) {
    $b->entity("Building_{$i}")
        ->with(new Transform3D(position: $pos))
        ->with(new MeshRenderer('building_hq', 'brick', batchable: true));
}
```

Entities like these are separate `DrawMesh` commands by default. Set `batchable: true` on the `MeshRenderer` and the `Renderer3DSystem` merges what is visible of one mesh + material pair into a single instanced draw; for thousands of copies that never change, emit one `DrawMeshInstanced` yourself (see [Rendering](/guide/rendering#gpu-instancing)).

## Benefits

- Entire world is version-controlled as PHP code
- Parameters change in one place  - world updates everywhere
- No external tool dependency
- Claude Code can generate and iterate geometry directly
- GPU instancing makes large worlds cheap to render

## Naming Convention

| Concept | Convention | Example |
|---|---|---|
| Geometry generators | `*Mesh` | `BoxMesh`, `LatheMesh` |
| Mesh IDs | `snake_case` | `'box_1x1x1'`, `'building_hq'` |
| Material IDs | `snake_case` | `'stone_wall'`, `'neon_glass'` |

## Mesh Caching

`MeshCache` provides file-based caching of generated mesh data for fast load times. `MeshCacheIO` handles serialization/deserialization. This is useful when procedural generation is expensive and the result doesn't change between runs. For a whole set of meshes see [Disk Cache for Mesh Sets](#disk-cache-for-mesh-sets).

### Disk Cache for Mesh Sets

`MeshSetCache` (v0.109) is an exact disk cache for a whole set of generated meshes (`array<int|string, MeshData>`), for builds that cost seconds, such as ground-following surfaces:

```php
use PHPolygon\Geometry\MeshSetCache;

$cache = MeshSetCache::fromEnvironment($cacheDir);          // off with PHPOLYGON_MESH_CACHE=0
$key = MeshSetCache::fingerprint('stage-2', (string) $cell, MeshSetCache::fingerprintTree($terrainDir, ['php', 'json']));
$meshes = $cache->remember('paths', $key, fn () => $set->build());
```

- The **caller's key** must change whenever the result can: parameters, terrain and asset files, and the files of the code that builds. The cache cannot see a closure. The engine adds its own stamp over `src/Geometry/*.php` and the file format number.
- `fingerprint(...strings)` and `fingerprintFiles(...paths)` hash absolute paths; use `fingerprintTree($dir, $extensions, $extra)` and `fingerprintRelative($base, ...$paths)` for a key that survives a moved install (relative paths and content, also under `phar://`).
- A hit is bit for bit the build: doubles are stored raw, a crc32, length and key digest are checked on read, and a damaged or foreign file is a miss and a rebuild. Disk errors never reach the caller. Files are written through a temporary file and a rename; a new key retires the old file of that name.
- `new MeshSetCache($dir, enabled: true, zlibLevel: 0)` (0 = fastest read, up to 9), `MeshSetCache::disabled()`, `hits()` and `misses()` for the log.
- Measured by the engine on 2026-11-23 (five staged sets, 265,658 vertices, 21 MB on disk): cold 4.79 s including the write, warm 0.08 to 0.09 s with an identical checksum.

`GroundMemo` (v0.109) wraps a ground height closure with an integer-keyed 0.1 mm memo; pass it to several `ConformingSurfaceSet`s instead of a plain callable and they share the ground samples. A point within 0.1 mm of an earlier one takes its height, so the meshes match an unshared build to about 1e-5, not bit for bit.

### Ground-Following Surfaces

`ConformingSurfaceSet` (v0.84) lays paths, plazas, yards, borders and inlays ON a terrain, with no floating slab, no slab edge seen from the side and no gap at joints. Shapes are signed distance fields from `RegionShape` (`circle`, `rect` with yaw, `polygon`, `polyline` with round caps).

```php
$set = new ConformingSurfaceSet($groundHeightAt, cell: 0.5, lift: 0.025, hemWidth: 0.35, hemSink: 0.05);
$set->add('plaza', RegionShape::circle(0, 0, 20))
    ->add('path', RegionShape::polyline($points, halfWidth: 1.5))
    ->border('plaza', 0.3, 'plaza_kerb')
    ->abut($road, lap: 0.3, minWidth: 1.2, closeWedge: true);   // v0.110, v0.111
$parts = $set->build();                                          // one MeshData per part
```

`abut(RegionShape $neighbour, float $lap = 0.3, float $minWidth = 0.0, bool $closeWedge = false)` lets a path run out flush against a neighbour surface that the ground function already reports (a road, a quay, a bridge deck). Inside the neighbour the lift fades to 0 over `$lap` and the surface ends exactly, so there is no bare-ground strip, no 2.5 cm end edge, and no kerb or hem inside the neighbour. `$minWidth` removes thin remnants that run tangentially along the neighbour's edge, and `$closeWedge` lets the hem run along the open wedge side edges. Without `abut()` the build is bit for bit the old one. Put `$lap`, `$minWidth`, `$closeWedge` and the neighbour shapes into a `MeshSetCache` key.

### Terrain Ground Meshes

`HeightfieldGrid` and `HeightfieldGround` (v0.114, extended in v0.116 and v0.158) turn a height function into ground meshes with holes and zones:

```php
use PHPolygon\Geometry\HeightfieldGrid;
use PHPolygon\Geometry\HeightfieldGround;
use PHPolygon\Geometry\HeightfieldHole;

$grid = HeightfieldGrid::sample($minX, $minZ, $maxX, $maxZ, cell: 2.0, height: $heightAt);   // the function is called once per lattice corner
$meshes = HeightfieldGround::build($grid, [HeightfieldHole::circle(40, 40, 6.0)], zone: fn (float $x, float $z): string => $x < 0 ? 'sand' : 'grass');
// array<zone name, MeshData>; the default zone is 'ground'
```

- Corners sit at `index * cell`, so tiles of one cell size share border positions, heights and normals bit for bit. The build is pure and static, so it also runs in a worker.
- Holes are convex outlines (`HeightfieldHole::rect`, `circle`, `convex`) cut exactly into the triangles they touch, with no T-junctions. `HeightfieldGround::contentKey()` folds grid, holes and options into a `MeshSetCache` key.
- **Masked ground** (v0.116): the height function may return `null` for a corner without ground (coasts, voids). A triangle exists only if all three corners have ground. `groundHeightAt($x, $z, $holes)` is the point query on exactly the meshed triangles.
- **Flat blocks** (opt-in `$flatBlock`): square blocks of cells that lie on one plane become one fan. The engine measured -25 % triangles on one 1.4 km field (466,178 triangles, 2 m cells, 2026-11-25); the saving depends on how flat the field is. **Best-fit diagonals** (opt-in `bestFitDiagonal: true` in `sample()`): each cell keeps the diagonal that follows a crease.
- **Zones** (`HeightfieldZones`, `LatticeCodec`): one zone number per corner, stored as text (`LatticeCodec::packHeights`, `packBytes`).
- **Smooth zone borders** (v0.158, opt-in `HeightfieldZoneBorder::smoothed('sand', 'grass', fn (int $i, int $j): ?bool => $isSand)`): a border at an angle to the lattice is cut along the zero line of a smoothed value instead of following triangle edges, so it is a polyline and not a staircase. The texture edge between the two materials stays hard.
- A `HeightmapCollider3D` cannot represent a hole; ground with a shaft needs a mesh collider. Bake the meshes and cache them with `MeshSetCache`.

### Cuts: CircularHole and RectCut

`CircularHole(centreU, centreV, radius, sides = 24, axis = 'y')` is the round counterpart of `PrismClip`: `outside($poly)` returns convex wedge pieces around a round hole, `cutMesh($mesh)` cuts a whole mesh, and `addWall($acc, $y0, $y1)` adds the rim wall. `RectCut::pieces([$u0, $u1, $v0, $v1], $holes)` returns the non-overlapping rectangles that cover a rectangle minus its holes, for example wall boxes around doors and windows.

### Further Generators

| Generator | Purpose |
|---|---|
| `HullLoftMesh` and `HullStation` (v0.113) | Ship hulls lofted from transverse stations: a sheer that rises towards the ends, a rocker keel, flared sides, optional wall thickness |
| `TubeLoftMesh`, `Implicit\DistanceGrid`, `Implicit\SurfaceNets`, `MeshDecimator`, `Hand\HandMesh` (v0.141) | Bent tubes, fused organic surfaces, quadric mesh decimation and a seamless procedural hand. A hand costs several seconds of CPU: bake it |
| `MeshAccumulator`, `PlanarFrame`, `PrismClip`, `EllipsoidShell`, `DiscMesh` (v0.108) | Flat-shaded plates, shafts, pads and shells with exact geometry from parameters only |
| `PolygonExtrude`, `WallWithOpenings`, `RoundMesh`, `BevelBoxMesh`, `MetricMesh`, `ArrayRun`, `MeshCleanup` | Hard-surface kit: extrusions with holes, walls with real reveals, metric UVs, arrays along paths, welding and topology checks |
| `CellRoof` (v0.124) | Pitched roofs over cell footprints (L shapes, courtyards) |
| `Atlas\ChartAtlas::build($positions, $indices, $density, $options)` (v0.138) | UV unwrap and outline-packed texture atlas for procedural meshes |
| `MergedMeshRegistry` | Merges placed parts into one world-space mesh under a fixed id |
## Built-in Primitives

| Generator | Parameters | Description |
|---|---|---|
| `BoxMesh::generate()` | `width`, `height`, `depth` | Axis-aligned box (24 vertices, 36 indices) |
| `CylinderMesh::generate()` | `radius`, `height`, `segments` | Cylinder |
| `SphereMesh::generate()` | `radius`, `stacks`, `slices` | UV sphere |
| `PlaneMesh::generate()` | `width`, `depth`, `subdivisions` | Flat plane in XZ |
| `WedgeMesh::generate()` | `peakZ` | Wedge/ramp |
| `TorusMesh`, `OctahedronMesh`, `QuadMesh` | see the class | Further primitives |
| `EllipseLoftMesh::generate()` | `rings`, `segments`, caps | Loft through elliptical cross-sections (`LoftRing`): limbs, hulls, bottles |
