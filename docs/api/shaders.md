# Shader API

## ShaderManager

Game-facing service available as `$engine->shaders` or via the `Shader` facade.

### Methods

| Method | Returns | Description |
|---|---|---|
| `register(id, definition)` | `void` | Register or override a shader |
| `has(id)` | `bool` | Check if a shader is registered |
| `get(id)` | `?ShaderDefinition` | Get a shader definition |
| `available()` | `string[]` | List all registered shader IDs |
| `use(shaderId)` | `void` | Activate global shader override |
| `reset()` | `void` | Reset to material-driven selection |
| `active()` | `?string` | Current override ID, or null |
| `isOverridden()` | `bool` | Whether a global override is active |

## ShaderDefinition

Readonly value object describing a shader program:

```php
use PHPolygon\Rendering\ShaderDefinition;

$def = new ShaderDefinition(
    vertexPath: 'resources/shaders/source/toon.vert.glsl',
    fragmentPath: 'resources/shaders/source/toon.frag.glsl',
);
```

## ShaderRegistry

Static registry mapping shader IDs to definitions. Used internally by the renderer; prefer `ShaderManager` / `Shader` facade for game code.

```php
use PHPolygon\Rendering\ShaderRegistry;

ShaderRegistry::register('id', $definition);
ShaderRegistry::get('id');      // ?ShaderDefinition
ShaderRegistry::has('id');      // bool
ShaderRegistry::ids();          // string[]
ShaderRegistry::clear();
```

## Backend Shader Pipeline

All shaders are authored in GLSL. Each 3D backend handles compilation differently:

| Backend | Pipeline |
|---|---|
| `VioRenderer3D` | GLSL handed to php-vio, which compiles it to SPIR-V and transpiles it for the active backend (HLSL for D3D11/D3D12, MSL for Metal, SPIR-V for Vulkan, GLSL for OpenGL) |
| `OpenGLRenderer3D` | GLSL compiled at runtime via `glCreateShader` |
| `VulkanRenderer3D` | GLSL compiled to SPIR-V at build time via `glslangValidator` |

The shader system is backend-agnostic  - `ShaderRegistry` stores GLSL source paths regardless of which renderer executes them.

## Built-in Shaders

Registered automatically when the 3D renderer is constructed:

| ID | Vertex | Fragment | Purpose |
|---|---|---|---|
| `default` | `mesh3d.vert.glsl` | `mesh3d.frag.glsl` | Full PBR with 10 procedural modes |
| `unlit` | `unlit.vert.glsl` | `unlit.frag.glsl` | Albedo + fog, no lighting; handles instanced batches |
| `normals` | `normals.vert.glsl` | `normals.frag.glsl` | Normal visualization |
| `depth` | `depth.vert.glsl` | `depth.frag.glsl` | Depth buffer visualization |
| `shadow` | `shadow.vert.glsl` | `shadow.frag.glsl` | Depth-only pass for shadow maps (internal) |
| `skybox` | `skybox.vert.glsl` | `skybox.frag.glsl` | Cubemap skybox |
| `fxaa` | `fxaa.vert.glsl` | `fxaa.frag.glsl` | Fullscreen FXAA post-process (internal, `AntiAliasing::FXAA`) |

## Material Shader Property

```php
use PHPolygon\Rendering\Material;

$mat = new Material(
    albedo: new Color(1.0, 0.0, 0.0),
    shader: 'unlit',  // defaults to 'default'
);
```

## Shader Resolution Priority

1. `SetShader` command override (via `Shader::use()`)
2. `Material::$shader` property
3. `'default'` fallback
