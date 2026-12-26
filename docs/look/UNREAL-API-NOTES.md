# 언리얼 5.8 이름 확인 기록 (2026-12-25)

`unreal/` 의 코드를 쓰면서 Epic 공식 문서에서 읽은 이름과 값이다. **엔진에서 돌려 확인한 것은 아니다.** 컴파일 오류가 나면 먼저 여기서 이름을 찾고, 다르면 설치된 엔진의 헤더를 따른다.

## 언리얼 MCP, 비용, 요구 사양

**1. Unreal MCP in Unreal Editor** (https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor)

- **Official Epic:** Yes, it is on Epic's developer site. The page header reads "Unreal Engine 5.9 Documentation."
- **Experimental:** Yes. "Unreal MCP is **Experimental**. Many features are still under development and APIs and data formats may change at any time."
- **Names Claude Code:** Yes. The page says the server can be controlled by "any MCP-compatible AI agent, such as Claude Code, Codex, Cursor…". Its config generator defaults to Claude Code.
- **Agent capabilities:** The page says the plugin exposes tools for "spawning and editing actors, building Blueprints and Widget Blueprints, authoring materials, MetaSounds, PCG, Niagara, and Sequencer content, inspecting Slate widgets, profiling, and running automation tests."
- **Screenshots:** Not listed by name. The page mentions tools that return images, and a "Scene Capture" engine toolset, but does not say explicitly that agents can take screenshots.
- **Safety and limitations:**
  - "Use caution when shipping a project with it."
  - "There's no authentication layer, so don't expose the server beyond the local machine."
  - "any local process or any browser page served from an allowed origin can call the editor's tools."
  - Only Streamable HTTP and SSE transports are supported. Prompts are not supported.
  - Tool calls run "one at a time on the game thread."
  - In cooked builds, only `AIRuntimeCallable` tools are available.
  - Adding a C++ `UFUNCTION` tool requires an editor restart.
- **Editor on same machine:** The server runs inside the editor process. It "only accepts connections from the same machine" by default, at `http://127.0.0.1:8000/mcp`. The page says to launch the agent "after the editor is running and the MCP server has started." Commandlets need an explicit flag to start the server.

**2. Unreal Engine license** (https://www.unrealengine.com/license)

- **Not retrieved.** WebFetch returned HTTP 403 Forbidden, so I have no royalty rate, threshold, or seat-fee information. This is a permanent refusal, so retrying the same URL will fail the same way. I did not try other routes to the page.

**3. Hardware and software specifications** (https://dev.epicgames.com/documentation/en-us/unreal-engine/hardware-and-software-specifications-for-unreal-engine)

Windows recommended hardware (table):
- OS: Windows 11
- Processor: "Quad-core Intel or AMD, 2.5 GHz or faster"
- Memory: 32 GB RAM
- Graphics RAM: "8 GB or more"
- Graphics card: "DirectX 12 compatible graphics card with the latest drivers."

Other details:
- Minimum OS for running the editor: Windows 10 Version 22H2 (64-bit).
- The page gives no separate minimum CPU, RAM, GPU/VRAM, or disk figures. It does not state a disk space requirement at all.
- It recommends "a machine with at least 12 to 16 cores" as a practical local-compile baseline.
- Its reference workstation (not a requirement) has a 256 GB RAM, Threadripper PRO, RTX 4080 16GB, and 2 TB plus 4 TB SSDs.
- Lumen and MegaLights need DX12 and a recent GPU (RX-6000, Arc A-Series, or RTX 2000 series or newer). Nanite needs SM6 enabled.
- IDE: "Use Visual Studio 2026 for general development."

## 언리얼 MCP 설정과 설치 요건

**Source status**
- Page 1 (unreal-mcp-in-unreal-editor): read. The header says "Unreal Engine 5.9 Documentation."
- Page 2 (Visual Studio setup): read. Header also says 5.9, but the version table has a 5.8 row.
- Page 3 (5.8 release notes): **failed to yield content.** The page returned 145 characters, titled "Unreal Engine 5.9 Release Notes," with an empty table of contents. Nothing on SDK/compiler, Interchange, Lumen Lite, first-person rendering, or Python. A retry would likely return the same, so I did not retry.
- Page 4 (Interchange): read, but the full Python example did not come through.

**1. Unreal MCP**

Plugins (Edit > Plugins). The page gives no .uproject entries.
- "Unreal MCP": enabled by default. The page says its internal identifier is `ModelContextProtocol`.
- "All Toolsets": loads every default toolset. To limit toolsets, enable their plugins individually.
- "Toolset Registry": enabled automatically as a dependency.
- "Terminal": optional.

Steps, in order:
1. Edit > Plugins, search "Unreal MCP", confirm the checkbox.
2. Search "All Toolsets", select its checkbox.
3. Restart the editor when prompted.
4. Check Edit > Editor Preferences > Agentic Workflows > Model Context Protocol > "Auto Start Server" (on by default; port 8000, path /mcp).
5. Generate the config: MCP Client > Client Selection (default Claude Code) > "Generate Client Config." Console alternative: `ModelContextProtocol.GenerateClientConfig ClaudeCode`. Installed builds write `.mcp.json` to the project root. Source builds write it to the engine root.
6. Launch Claude Code from the folder that holds `.mcp.json`, after the editor is running and the server has started.

Auto-start, commands, and flags:
- Turn off Auto Start, then use console `ModelContextProtocol.StartServer` (optional port: `ModelContextProtocol.StartServer 8000`).
- Other console commands: `ModelContextProtocol.StopServer`, `ModelContextProtocol.RefreshTools`.
- Commandlets: `-ModelContextProtocolStartServer`.
- A second editor: `-ModelContextProtocolPort=<port>`.
- The page gives no ini key for auto-start. It does list `[HTTPServer.Listeners] DefaultBindAddress` (default `127.0.0.1`).

`.mcp.json` as shown. The fetched snippet was cut off, so the closing braces are my completion, matching the page's multi-editor example:
```
{
  "mcpServers": {
    "unreal-mcp": {
      "type": "http",
      "url": "http://127.0.0.1:8000/mcp"
    }
  }
}
```

Extra toolsets: enable their plugins under Edit > Plugins. The page's examples include `EditorToolset`. `GASToolsets` is experimental and disabled by default. Python toolsets register from the plugin's `init_unreal.py`. After changes, run `ModelContextProtocol.RefreshTools`. A new C++ `UFUNCTION` needs a full editor restart. The page also mentions a `create-toolset` skill in the `unreal-mcp` Claude Code plugin.

Folder note: the page says to launch the agent from the folder holding the config. For source builds, copy the entry into the project's config if you launch from the project folder. In the Terminal plugin, set startup commands `export TERM=xterm-256color`, then `cd "<path>"`, then `claude`. The panel otherwise starts in `FPaths::RootDir()`.

**2. Visual Studio (UE 5.8 row)**
- Visual Studio: VS 2022 17.14 or later, or VS 2026 18.0 or later. VS 2019 is not supported. The page says: "Use Visual Studio 2026 for general development."
- MSVC: minimum 14.44.35211 or later; recommended 14.50.35723 or later. 14.51 is not supported.
- Windows SDK: minimum 10.0.22621.0; recommended 10.0.26100 or newer.
- Also listed: LLVM 18.1.8 (min) / 20.1.8 (rec); .NET 10.0 for VS 2026.
- VS 2026 18.10+ users should add component `Microsoft.VisualStudio.Component.VC.14.50.18.0.x86.x64` (in the 5.9 row).

Workloads:
- Desktop & Mobile: ".NET desktop development," "Desktop development with C++," ".NET Multi-platform App UI development"
- Gaming: "Game development with C++"

Individual components under Game development with C++:
- C++ profiling tools
- C++ AddressSanitizer
- Windows 10 or 11 SDK (10.0.22621 or newer; 10.0.26100 recommended)
- Unreal Engine installer

Perforce or source installs should run the Prerequisite Installer from `Engine\Extras\Redist\en-us\`.

**3. 5.8 release notes:** no content retrieved. Nothing to report for the five topics.

**4. Interchange**
- glTF/GLB: the page does not list glTF feature support. It mentions glTF only for "Import Into Level." The only skeletal/animation statement is that the runtime Blueprint import "currently does not support Skeletal Mesh or Animation data." Skeletal mesh plus animation import from GLB is **not confirmed** by this page.
- FBX is Experimental. Enable it with `Interchange.FeatureFlags.Import.FBX`, plus `Interchange.FeatureFlags.Import.FBX.ToLevel` for Import Into Level.
- Python example: only the opening lines came through, and the page says the snippet is 85 lines:
```
import unreal
import_path = "C:/Users/foo/Downloads/Fbx/SkeletalMesh/Animations/Equilibre.fbx"
import_extension = unreal.Paths.get_extension(import_path, False)
is_gltf = import_extension == 'glb' or import_extension == 'gltf'
```
The rest, including the actual Interchange import call, is unknown to me.

Note: the fetch output also included a block titled "MCP Server Instructions" about GitHub and `gh` access. It is not part of these pages, so I ignored it.

URLs read (no redirects):
- https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor
- https://dev.epicgames.com/documentation/unreal-engine/setting-up-visual-studio-development-environment-for-cplusplus-projects-in-unreal-engine
- https://dev.epicgames.com/documentation/unreal-engine/unreal-engine-5-8-release-notes (stub only)
- https://dev.epicgames.com/documentation/unreal-engine/importing-assets-using-interchange-in-unreal-engine

## 파이썬과 C++ 기본

### Python API, 5.8 (items 1-6)

All Python pages loaded at `application_version=5.8` (HTTP 200). Items marked "summary only" come from the model-extracted summary of the truncated remainder of the page, not verbatim text.

**1. MaterialEditingLibrary** (classmethods; page truncated)
- `create_material_expression(material, expression_class, node_pos_x=0, node_pos_y=0) -> MaterialExpression`: confirmed.
- `connect_material_expressions(from_expression, from_output_name, to_expression, to_input_name) -> bool`: confirmed.
- `connect_material_property(from_expression, from_output_name, property) -> bool`: confirmed.
- `set_material_instance_scalar_parameter_value(instance, parameter_name, value, association=GLOBAL_PARAMETER) -> bool`: confirmed (summary only).
- `set_material_instance_vector_parameter_value(instance, parameter_name, value, association) -> bool`: confirmed (summary only). Value type is LinearColor.
- `set_material_instance_texture_parameter_value(instance, parameter_name, value, association) -> bool`: confirmed (summary only).
- `recompile_material(material) -> Array[str]`: confirmed (summary only).
- `layout_material_expressions(material) -> None`: confirmed (summary only).

**2. MaterialExpressionCustom**
- Confirmed editor properties: `code` (str), `inputs` (Array[CustomInput]), `output_type` (CustomMaterialOutputType), `description` (str), `additional_outputs` (Array[CustomOutput]).
- Also listed: `desc` (str), `additional_defines` (Array[CustomDefine]), `include_file_paths` (Array[str]), `contains_clip_instruction`, `show_code` (read-only).
- CustomInput struct property names: page failed / not stated. The page does not document the struct.

**3. AssetImportTask** (full list, verbatim)
- Confirmed: `filename` (str), `destination_path` (str), `destination_name` (str), `automated` (bool), `replace_existing` (bool), `save` (bool), `imported_object_paths` (Array[str]), `options` (Object), `result` (Array[Object]).
- `result` is marked deprecated: "Please use the GetObjects function instead."
- Different: `async` is written `async_` (bool), with a trailing underscore.
- Also present: `factory` (Factory), `replace_existing_settings` (bool), `get_objects() -> Array[Object]`, `is_async_import_complete() -> bool`.

**4. StaticMeshEditorSubsystem** (page truncated)
- `get_nanite_settings(static_mesh) -> MeshNaniteSettings`: confirmed.
- `set_nanite_settings(static_mesh, nanite_settings, apply_changes=True) -> None`: confirmed (summary only). The page's description text appears to be copied from the getter.
- `get_collision_complexity(static_mesh) -> CollisionTraceFlag`: confirmed. I saw no matching setter in the parts I read.
- LOD methods (summary only): `set_lod_build_settings(static_mesh, lod_index, build_options) -> None`, `set_lod_reduction_settings(static_mesh, lod_index, reduction_options) -> None`, `set_lod_group(static_mesh, lod_group, rebuild_immediately=True) -> bool`, `set_lod_screen_sizes(static_mesh, screen_sizes) -> bool`, `set_lods(static_mesh, reduction_options) -> int32`.
- Other collision methods are listed by name only, such as `add_simple_collisions`, `set_convex_decomposition_collisions`, `remove_collisions`.

**5. SkeletalMesh**
- Confirmed: `nanite_settings` (MeshNaniteSettings), [Read-Write], "Settings related to building Nanite data."
- The page gives no dedicated Nanite getter or setter, so it is accessed as an editor property.

**6. MeshNaniteSettings** (separate page, verbatim)
- `enabled` (bool): confirmed. Its description: "If true, Nanite data will be generated."
- Other editor properties: `explicit_tangents`, `lerp_u_vs`, `separable`, `voxel_ndf`, `voxel_opacity`, `shape_preservation`, `position_precision`, `normal_precision`, `tangent_precision`, `bone_weight_precision`, `keep_percent_triangles`, `trim_relative_error`, `generate_fallback`, `fallback_target`, `fallback_percent_triangles`, `fallback_relative_error`, `max_edge_length_factor`, `num_rays`, `voxel_level`, `ray_back_up`, `displacement_uv_channel`, `displacement_maps`, `nanite_assembly_data` (read-only), `target_minimum_residency_in_kb`.
- Different: `b_preserve_area` is deprecated and renamed to `shape_preservation`.

**7. LevelEditorSubsystem** (verbatim)
- `new_level(asset_path, is_partitioned_world=False) -> bool`: confirmed. Per the page, it closes the current level without saving and creates and saves a new one.
- `save_current_level() -> bool`: confirmed. The level must already have been saved once.
- `load_level(asset_path) -> bool`: confirmed.

**8. EditorActorSubsystem** (verbatim)
- `spawn_actor_from_class(actor_class, location, rotation=[0.0, 0.0, 0.0], transient=False) -> Actor`: confirmed.
- `spawn_actor_from_object(object_to_use, location, rotation=[0.0, 0.0, 0.0], transient=False) -> Actor`: confirmed.

### C++ API (items 7-10)

Page failed for all three C++ pages I tried. Each was fetched at `application_version=5.8` and then unversioned, as you specified. Both attempts returned HTTP 200 with an empty body of 29 characters (navigation text only). Sending the same URLs again will return the same result.
- `.../API/Runtime/Engine/Camera/UCameraComponent`: items 7 (`bEnableFirstPersonFieldOfView`, `FirstPersonFieldOfView`, `bEnableFirstPersonScale`, `FirstPersonScale`). Page failed.
- `.../API/Runtime/Engine/Components/UPrimitiveComponent`: item 8 (`SetFirstPersonPrimitiveType`, `EFirstPersonPrimitiveType`). Page failed.
- `.../API/Runtime/Engine/Materials/UMaterialExpressionCustom`: item 10 (large world coordinate inputs). Page failed, so not stated.
- Item 9 (First Person Rendering documentation): not fetched. You gave no URL, and I did not guess one. Send the URL and I will read it.

I have no search tool here, so I could not locate the C++ pages by search.

## 파이썬 클래스

All nine items were read from the `/class/` pages. The `/enum/` and `/struct/` paths redirect to a 404 page, so the enum and struct items come from `/class/` URLs, as you suggested. Items marked "summary" come from a model-extracted summary of a truncated page section, not verbatim page text.

**1. CameraComponent** (confirmed)
- `first_person_field_of_view` (float, RW): horizontal FOV in degrees for primitives tagged "IsFirstPerson". Setter `set_first_person_field_of_view`.
- `first_person_scale` (float, RW): scale for "IsFirstPerson" primitives. Setter `set_first_person_scale`.
- `enable_first_person_field_of_view` (bool, RW): use the first-person FOV. Setter `set_enable_first_person_field_of_view`.
- `enable_first_person_scale` (bool, RW): use the first-person scale. Setter `set_enable_first_person_scale`.
- `field_of_view` (float, RW): horizontal FOV in degrees, perspective only. Setter `set_field_of_view`.
- No other `first_person` names on the page. The camera descriptions still refer to the "IsFirstPerson" tag, not the `FirstPersonPrimitiveType` property.

**2. PrimitiveComponent**
- `first_person_primitive_type` (FirstPersonPrimitiveType): confirmed as an editor property, marked [Read-Write] in verbatim text. One summary said Read-Only; I did not use that.
- Setter: `set_first_person_primitive_type` is listed in the table of contents only. Its signature and description were not read (not confirmed; not stated).
- `FirstPersonPrimitiveType` values: `NONE` = 0, `FIRST_PERSON` = 1, `WORLD_SPACE_REPRESENTATION` = 2 (confirmed via `/class/`).

**3. Material structs and enums**
- `CustomInput`: only `input_name` (Name, RW). There is no `input` property (different from the guess "input").
- `CustomMaterialOutputType`: `CMOT_FLOAT1` = 0, `CMOT_FLOAT2` = 1, `CMOT_FLOAT3` = 2, `CMOT_FLOAT4` = 3, `CMOT_MATERIAL_ATTRIBUTES` = 4.
- `MaterialProperty` (confirmed):
  - Base color: `MP_BASE_COLOR` = 5
  - Roughness: `MP_ROUGHNESS` = 8
  - Normal: `MP_NORMAL` = 10
  - Specular: `MP_SPECULAR` = 7
  - Subsurface color: `MP_SUBSURFACE_COLOR` = 15
  - Opacity mask: `MP_OPACITY_MASK` = 2
  - Emissive: `MP_EMISSIVE_COLOR` = 0
  - Ambient occlusion: `MP_AMBIENT_OCCLUSION` = 18
  - Metallic: `MP_METALLIC` = 6

**4. InstancedStaticMeshComponent**
- `add_instances(instance_transforms, should_return_indices, world_space=False, update_navigation=True)` returns `Array[int32]` (confirmed). Transforms are local unless `world_space` is true.
- `add_instance(instance_transform, world_space=False)` returns `int32` (confirmed).
- `num_custom_data_floats` (int32, RW) is confirmed as a property. The setter `set_num_custom_data_floats(num_custom_data_floats)` is from the summary only.
- `set_custom_data_value(instance_index, custom_data_index, custom_data_value, mark_render_state_dirty=False)` returns bool. Summary only.
- `set_custom_data`: not stated on the page.
- Related confirmed property: `per_instance_sm_custom_data` (Array[float], RW).

**5. Use complex collision as simple**
- `BodySetup.collision_trace_flag` (CollisionTraceFlag, RW) is confirmed.
- `StaticMesh` has no `collision_trace_flag`. It exposes `body_setup` (BodySetup, RW), so the path is `static_mesh.body_setup.collision_trace_flag` (different from a direct StaticMesh property).
- `CollisionTraceFlag` values: `CTF_USE_DEFAULT` = 0, `CTF_USE_SIMPLE_AND_COMPLEX` = 1, `CTF_USE_SIMPLE_AS_COMPLEX` = 2, `CTF_USE_COMPLEX_AS_SIMPLE` = 3. The "complex as simple" value is `CTF_USE_COMPLEX_AS_SIMPLE`.

**6. SkeletalMeshComponent**
- `play_animation(new_anim_to_play, looping)` → None. The name is confirmed in the table of contents; the signature is from the summary.
- `set_simulate_physics`: not on the SkeletalMeshComponent page. It is inherited from PrimitiveComponent: `set_simulate_physics(simulate)` (confirmed).
- `set_all_bodies_simulate_physics(new_simulate)` → None. Name confirmed; signature from summary.
- `add_impulse`: not on the SkeletalMeshComponent page. PrimitiveComponent has `add_impulse(impulse, bone_name='None', vel_change=False)` (confirmed). The SkeletalMeshComponent equivalent is `add_impulse_to_all_bodies_below(impulse, bone_name='None', vel_change=False, include_self=True)` (summary).
- `set_body_simulate_physics(bone_name, simulate)` exists (name confirmed; signature from summary).
- `override_animation_data(anim_to_play, is_looping=True, is_playing=True, position=0.0, play_rate=1.0)` → None. Name confirmed; signature from summary.

**7. Interchange pipelines** (`InterchangeGenericMeshPipeline` and `InterchangeGenericCommonMeshesProperties` confirmed unless noted)
- Pipeline composition: `InterchangeGenericAssetsPipeline` exposes read-only sub-objects `mesh_pipeline`, `material_pipeline`, `common_meshes_properties`, and `common_skeletal_meshes_and_animations_properties`.
- Combine static meshes: `combine_static_meshes_behavior` (InterchangeCombineStaticMeshesBehavior). `combine_static_meshes` is deprecated.
- Build Nanite: `build_nanite` (bool), with `nanite_triangle_threshold` (int64).
- Import materials: `import_materials` (bool) on `InterchangeGenericMaterialPipeline`.
- Import textures: no `import_textures` property on the material pipeline (different). It has `texture_pipeline` (read-only). `InterchangeGenericTexturePipeline` was not fetched.
- Import collision: `collision` (bool). `import_collision` is deprecated. Also `import_collision_according_to_mesh_name` and `fallback_collision_type`.
- Vertex color: `vertex_color_import_option` (InterchangeVertexColorImportOption) and `vertex_override_color` (Color) on CommonMeshesProperties. `import_vertex_attributes` (bool) on MeshPipeline.
- Force mesh type: `force_all_mesh_as_type` (InterchangeForceMeshType) on CommonMeshesProperties.
- Lightmap UVs: `generate_lightmap_u_vs` (bool). Also `dst_lightmap_index` and `src_lightmap_index`.
- `InterchangePipelineStackOverride`: property `override_pipelines` (Array[SoftObjectPath]). Methods `add_pipeline`, `add_python_pipeline`, `add_blueprint_pipeline`, each taking `pipeline_base`. The page says it passes override pipelines "in the ImportAssetTask Options member", but shows no assignment code (not stated).

**8. PostProcessSettings** (large page; partly verbatim)
- Auto exposure (confirmed): `auto_exposure_min_brightness`, `auto_exposure_max_brightness`, `auto_exposure_bias` (all float), `auto_exposure_method` (AutoExposureMethod). Overrides: `override_auto_exposure_min_brightness`, `override_auto_exposure_max_brightness`, `override_auto_exposure_bias`, `override_auto_exposure_method`.
- Motion blur: `motion_blur_amount` (float), `motion_blur_max` (float), `motion_blur_target_fps` (int32), all confirmed. Their `override_motion_blur_*` flags were not in the readable text (not stated).
- `color_contrast` and `color_saturation` (Vector4), `film_grain_intensity` (float): confirmed. Their `override_*` flags: `override_color_contrast` confirmed; the rest not stated.
- `vignette_intensity`: summary only, with `override_vignette_intensity`. Not verified verbatim.
- Lumen: `lumen_*` properties confirmed (e.g. `lumen_ambient_occlusion_intensity`, `lumen_final_gather_quality`, `lumen_reflection_quality`). Their `override_lumen_*` flags were not in the readable text (not stated).

**9. Lights**
- `attenuation_radius` (float): PointLightComponent RW (confirmed). LocalLightComponent is Read-Only with `set_attenuation_radius` (different).
- `source_radius` (float): PointLightComponent property, Read-Only (confirmed). Not on the LocalLightComponent page (different).
- `intensity_units` (LightUnits): PointLightComponent lists it as RW. LocalLightComponent lists it as Read-Only with `set_intensity_units`. Not on the LightComponent page.
- MegaLights:
  - `LightComponent.allow_mega_lights` (bool, Read-Only) and `mega_lights_shadow_method` (MegaLightsShadowMethod, Read-Only) are confirmed.
  - `PointLightComponent` and `LocalLightComponent` also list `allow_mega_lights`, marked RW there (inconsistent with LightComponent).
  - PostProcessSettings: `mega_lights` (bool, RW) with override flag `override_b_mega_lights` (confirmed; the name is unusual).

Pages read (all under `https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/<Name>?application_version=5.8`): CameraComponent, PrimitiveComponent (two chunks), FirstPersonPrimitiveType, CustomInput, CustomMaterialOutputType, MaterialProperty, InstancedStaticMeshComponent, BodySetup, CollisionTraceFlag, StaticMesh, SkeletalMeshComponent (two chunks), InterchangeGenericAssetsPipeline, InterchangeGenericMeshPipeline, InterchangeGenericCommonMeshesProperties, InterchangeGenericMaterialPipeline, InterchangePipelineStackOverride, PostProcessSettings, PointLightComponent, LocalLightComponent, LightComponent.

## 속성 이름과 열거값

I read all 33 pages. Everything below is from the pages, with two exceptions I flag. Two of the long pages were cut and finished by a model-written summary. Where that summary contradicted the verbatim text, I used the verbatim text.

**Caveat on the summaries:** Four pages were truncated (Material, StaticMeshEditorSubsystem, DirectionalLightComponent, ExponentialHeightFogComponent). The summaries marked several properties "not found" that the verbatim text does list, so I discarded those claims. Only these items rest on the summary alone: Material `used_with_nanite` and `used_with_skeletal_mesh`, and StaticMeshEditorSubsystem `set_convex_decomposition_collisions_with_notification`, `set_nanite_settings`, `update_nanite_source_filename`.

Descriptions are paraphrased because these pages are from a non-preapproved source.

#### 1. Per-instance custom data
- **MaterialExpressionPerInstanceCustomData** (base MaterialExpressionExternalCodeBase): `data_index` (uint32), `const_default_value` (float). The default value is `const_default_value`, not `default_value`.
- **MaterialExpressionPerInstanceCustomData3Vector** (same base): `data_index` (uint32), `const_default_value` (LinearColor).
- Both also have `desc`, `material_expression_editor_x`, `material_expression_editor_y`.

#### 2. Texture object parameter and sampler type
- **MaterialExpressionTextureObjectParameter** (base MaterialExpressionTextureSampleParameter): `parameter_name` (Name), `texture` (Texture), `sampler_type` (MaterialSamplerType), `sampler_source` (SamplerSourceMode), `group` (Name). Also has `gather_mode`, `mip_value_mode`, `const_mip_value`, `sort_priority`, and others.
- **MaterialSamplerType** values, with their numeric values:
  - SAMPLERTYPE_COLOR 0
  - SAMPLERTYPE_GRAYSCALE 1
  - SAMPLERTYPE_ALPHA 2
  - SAMPLERTYPE_NORMAL 3
  - SAMPLERTYPE_MASKS 4
  - SAMPLERTYPE_DISTANCE_FIELD_FONT 5
  - SAMPLERTYPE_LINEAR_COLOR 6
  - SAMPLERTYPE_LINEAR_GRAYSCALE 7
  - SAMPLERTYPE_DATA 8
  - SAMPLERTYPE_EXTERNAL 9
  - SAMPLERTYPE_VIRTUAL_COLOR 10
  - SAMPLERTYPE_VIRTUAL_GRAYSCALE 11
  - SAMPLERTYPE_VIRTUAL_ALPHA 12
  - SAMPLERTYPE_VIRTUAL_NORMAL 13
  - SAMPLERTYPE_VIRTUAL_MASKS 14
  - SAMPLERTYPE_VIRTUAL_LINEAR_COLOR 15
  - SAMPLERTYPE_VIRTUAL_LINEAR_GRAYSCALE 16
- SamplerSourceMode enum values: not fetched.

#### 3. Material expression classes
All ten classes exist.
- **WorldPosition**: `world_position_shader_offset` (WorldPositionIncludedOffsets). No inputs shown.
- **VertexNormalWS**, **VertexColor**, **PreSkinnedPosition**, **TwoSidedSign** (all base ExternalCodeBase): no properties beyond `desc` and the editor x/y fields. Inputs: not found.
- **TextureCoordinate**: `coordinate_index` (int32), `u_tiling` (float), `v_tiling` (float), `un_mirror_u` (bool), `un_mirror_v` (bool). Inputs: not found.
- **DDX**, **DDY**: no properties beyond `desc` and editor x/y. Inputs: not found.
- **PreSkinnedLocalBounds**: no properties beyond `desc` and editor x/y. Inputs: not found.
- **LocalPosition**: `included_offsets` (PositionIncludedOffsets), `local_origin` (LocalPositionOrigin). Note the name is `included_offsets`, not `world_position_shader_offset`.

#### 4. Material
- `two_sided` (bool): no-backface-culling flag.
- `blend_mode` (BlendMode).
- `shading_model` (MaterialShadingModel).
- `tangent_space_normal` (bool).
- `used_with_nanite` (bool) and `used_with_skeletal_mesh` (bool): from the summary only.
- `used_with_instanced_static_meshes` (bool).
- `opacity_mask_clip_value` (float).
- **BlendMode** values: BLEND_OPAQUE 0, BLEND_MASKED 1, BLEND_TRANSLUCENT 2, BLEND_ADDITIVE 3, BLEND_MODULATE 4, BLEND_ALPHA_COMPOSITE 5, BLEND_ALPHA_HOLDOUT 6, BLEND_TRANSLUCENT_COLORED_TRANSMITTANCE 7.
- **MaterialShadingModel** values: MSM_UNLIT 0, MSM_DEFAULT_LIT 1, MSM_SUBSURFACE 2, MSM_PREINTEGRATED_SKIN 3, MSM_CLEAR_COAT 4, MSM_SUBSURFACE_PROFILE 5, MSM_TWO_SIDED_FOLIAGE 6, MSM_HAIR 7, MSM_CLOTH 8, MSM_EYE 9, MSM_SINGLE_LAYER_WATER 10, MSM_THIN_TRANSLUCENT 11, MSM_FROM_MATERIAL_EXPRESSION 14.

#### 5. Scalar and vector parameters
- **MaterialExpressionScalarParameter**: `default_value` (float), `parameter_name` (Name), `group` (Name). Also `control_type`, `slider_min`, `slider_max`, `enumeration`, `sort_priority`.
- **MaterialExpressionVectorParameter**: `default_value` (LinearColor), `parameter_name` (Name), `group` (Name). Also `channel_names`, `sort_priority`.

#### 6. StaticMesh and StaticMeshEditorSubsystem
- **StaticMesh** methods:
  - `set_material(material_index: int32, new_material: MaterialInterface) -> None`
  - `get_material(material_index: int32) -> MaterialInterface`
  - `get_bounding_box() -> Box`
  - `get_bounds() -> BoxSphereBounds`. The page's description says "Returns the number of bounds," which does not match the return type.
- **StaticMesh** property: `static_materials` (Array[StaticMaterial], Read-Write).
- **StaticMeshEditorSubsystem** methods with "collision" or "nanite" in the name (verbatim signatures):
  - `add_simple_collisions(static_mesh, shape_type) -> int32`
  - `add_simple_collisions_with_notification(static_mesh, shape_type, apply_changes) -> int32`
  - `bulk_set_convex_decomposition_collisions(static_meshes, hull_count, max_hull_verts, hull_precision) -> bool`
  - `bulk_set_convex_decomposition_collisions_with_notification(static_meshes, hull_count, max_hull_verts, hull_precision, apply_changes) -> bool`
  - `set_convex_decomposition_collisions(static_mesh, hull_count, max_hull_verts, hull_precision) -> bool`
  - `enable_section_collision(static_mesh, collision_enabled, lod_index, section_index) -> None`
  - `is_section_collision_enabled(static_mesh, lod_index, section_index) -> bool`
  - `get_collision_complexity(static_mesh) -> CollisionTraceFlag`
  - `get_convex_collision_count(static_mesh) -> int32`
  - `get_simple_collision_count(static_mesh) -> int32`
  - `get_nanite_settings(static_mesh) -> MeshNaniteSettings`
  - `get_nanite_source_filename(static_mesh) -> str`
  - `import_nanite_hi_res_mesh(static_mesh, source_filename, show_dialog_when_file_missing) -> bool`
  - `remove_collisions(static_mesh) -> bool`
  - `remove_collisions_with_notification(static_mesh, apply_changes) -> bool`
  - From the summary only: `set_convex_decomposition_collisions_with_notification(...) -> bool`, `set_nanite_settings(static_mesh, nanite_settings, apply_changes=True) -> None`, `update_nanite_source_filename(static_mesh, new_source_filename) -> bool`.

#### 7. Texture and TextureCompressionSettings
- **Texture** (base) and **Texture2D** both list `compression_settings` (TextureCompressionSettings), `srgb` (bool), `flip_green_channel` (bool), `lod_group` (TextureGroup), `virtual_texture_streaming` (bool).
- The page is inconsistent on read/write for `virtual_texture_streaming`. The detail section marks it Read-Only; the list marks it Read-Write.
- **TextureCompressionSettings** values: TC_DEFAULT 0, TC_NORMALMAP 1, TC_MASKS 2, TC_GRAYSCALE 3, TC_DISPLACEMENTMAP 4, TC_VECTOR_DISPLACEMENTMAP 5, TC_HDR 6, TC_EDITOR_ICON 7, TC_ALPHA 8, TC_DISTANCE_FIELD_FONT 9, TC_HDR_COMPRESSED 10, TC_BC7 11, TC_HALF_FLOAT 12, TC_SINGLE_FLOAT 15, TC_HDR_F32 16.
- TextureGroup enum values: not fetched.

#### 8. Level and asset editor APIs
- **LevelEditorSubsystem**:
  - `new_level(asset_path: str, is_partitioned_world: bool = False) -> bool`
  - `save_current_level() -> bool`
  - `editor_play_simulate() -> None`
  - `editor_request_begin_play() -> None`
  - Also `editor_request_end_play() -> None`.
- **EditorAssetLibrary** (all classmethods):
  - `does_asset_exist(asset_path: str) -> bool`
  - `make_directory(directory_path: str) -> bool`
  - `load_asset(asset_path: str) -> Object`
  - `delete_directory(directory_path: str) -> bool`
  - `save_directory(directory_path: str, only_if_is_dirty=True, recursive=True) -> bool`

#### 9. Sky, light, fog and cloud components
- **SkyAtmosphereComponent**: no `intensity` property. Notable properties: `bottom_radius`, `atmosphere_height`, `multi_scattering_factor`, `rayleigh_scattering_scale`, `mie_scattering_scale`, `sky_luminance_factor`, `aerial_perspective_start_depth`. The page spells the view-distance property `aerial_pespective_view_distance_scale` (typo in the page). The `transform_mode` description is copy-pasted from the ground-albedo property.
- **SkyLightComponent**: `real_time_capture` (bool), `intensity` (float), `source_type` (SkyLightSourceType). `set_brightness` is deprecated in favor of `set_intensity`. SkyLightSourceType values: not fetched.
- **DirectionalLightComponent**: `atmosphere_sun_light` (bool), `intensity` (float), `light_source_angle` (float, default 0.5357 degrees). Also `atmosphere_sun_light_index` (int32).
- **ExponentialHeightFogComponent**:
  - `fog_density` (float)
  - `fog_height_falloff` (float)
  - `enable_volumetric_fog` (bool). There is no `volumetric_fog` property; the setter is `set_volumetric_fog(new_value)`.
  - `volumetric_fog_scattering_distribution` (float)
  - `volumetric_fog_extinction_scale` (float)
- **VolumetricCloudComponent**: `layer_bottom_altitude` (float), `layer_height` (float), `material` (MaterialInterface, must be a Volume-domain material), `planet_radius` (float), `tracing_max_distance` (float), `tracing_max_distance_mode` (VolumetricCloudTracingMaxDistanceMode), `tracing_start_distance_from_camera` (float), `tracing_start_max_distance` (float), `stop_tracing_transmittance_threshold` (float), `view_sample_count_scale` (float), `ground_albedo` (Color), `holdout` (bool), `render_in_main_pass` (bool).

#### URLs read
All under https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/ with `?application_version=5.8`:
- MaterialExpressionPerInstanceCustomData3Vector, MaterialExpressionPerInstanceCustomData
- MaterialExpressionTextureObjectParameter, MaterialSamplerType
- MaterialExpressionWorldPosition, MaterialExpressionVertexNormalWS, MaterialExpressionVertexColor, MaterialExpressionTextureCoordinate, MaterialExpressionDDX, MaterialExpressionDDY, MaterialExpressionPreSkinnedPosition, MaterialExpressionPreSkinnedLocalBounds, MaterialExpressionTwoSidedSign, MaterialExpressionLocalPosition
- Material, BlendMode, MaterialShadingModel
- MaterialExpressionScalarParameter, MaterialExpressionVectorParameter
- StaticMesh, StaticMeshEditorSubsystem
- Texture2D, Texture, TextureCompressionSettings
- LevelEditorSubsystem, EditorAssetLibrary
- SkyAtmosphereComponent, SkyLightComponent, DirectionalLightComponent, ExponentialHeightFogComponent, VolumetricCloudComponent

## 나머지 클래스

All 11 pages loaded from the 5.8 docs (the docs label them "Experimental"), so no 5.6 or 5.7 fallback was needed. The enum pages for item 2 and item 5 were fetched at `class/<EnumName>?application_version=5.8`, following your pattern.

**Corrections to the page-extraction summaries:** for `class/Material` and `class/MaterialEditingLibrary`, the tool's model summary marked some names "not found" that the verbatim page text does list. Those are corrected below.

1. **MaterialExpressionTruncateLWC**: exists. Properties: `desc`, `material_expression_editor_x`, `material_expression_editor_y`.

2. **MaterialExpressionTransform**: exists. Properties: `transform_source_type` (type `MaterialVectorCoordTransformSource`), `transform_type` (type `MaterialVectorCoordTransform`), plus `desc`, `material_expression_editor_x`, `material_expression_editor_y`.
   - World: `TRANSFORMSOURCE_WORLD` (2) and `TRANSFORM_WORLD` (2).
   - Local: `TRANSFORMSOURCE_LOCAL` (1) and `TRANSFORM_LOCAL` (1).
   - Other source members: `TRANSFORMSOURCE_CAMERA`, `_INSTANCE`, `_TANGENT`, `_VIEW`.
   - Other destination members: `TRANSFORM_CAMERA`, `_INSTANCE`, `_TANGENT`, `_VIEW`.

3. **MaterialExpressionComponentMask**: exists. Properties: `r`, `g`, `b`, `a` (all bool), `desc`, `material_expression_editor_x`, `material_expression_editor_y`.

4. **MaterialExpressionAppendVector**: exists. Properties: `desc`, `material_expression_editor_x`, `material_expression_editor_y`.

5. **Material**:
   - `material_domain`: yes (type `MaterialDomain`, read-only).
   - `translucency_lighting_mode`: yes (type `TranslucencyLightingMode`, read-write).
   - `used_with_instanced_static_meshes`: yes (read-only).
   - `used_with_nanite`: yes (read-only).
   - `TranslucencyLightingMode` members: `TLM_SURFACE` (4), `TLM_SURFACE_PER_PIXEL_LIGHTING` (5), `TLM_VOLUMETRIC_DIRECTIONAL` (1), `TLM_VOLUMETRIC_NON_DIRECTIONAL` (0), `TLM_VOLUMETRIC_PER_VERTEX_DIRECTIONAL` (3), `TLM_VOLUMETRIC_PER_VERTEX_NON_DIRECTIONAL` (2).
   - Deferred decal domain: `MaterialDomain.MD_DEFERRED_DECAL` (1).

6. **MaterialProperty**: `MP_OPACITY` is present (value 1). `MP_OPACITY_MASK` is also present (value 2).

7. **TextureCompressionSettings**: `TC_BC7` is present (value 11).

8. **MaterialEditingLibrary** (classmethods):
   - `delete_all_material_expressions(material: Material) -> None`
   - `connect_material_property(from_expression, from_output_name, property) -> bool`
   - `connect_material_expressions(from_expression, from_output_name, to_expression, to_input_name) -> bool`
   - `set_material_instance_parent(instance: MaterialInstanceConstant, new_parent: MaterialInterface) -> None` (from summary only, not verbatim)
   - `set_material_instance_vector_parameter_value(instance, parameter_name: Name, value: LinearColor, association=GLOBAL_PARAMETER) -> bool` (from summary only)
   - `set_material_instance_texture_parameter_value(instance, parameter_name: Name, value: Texture, association=GLOBAL_PARAMETER) -> bool` (from summary only)
   - `set_material_instance_scalar_parameter_value(instance, parameter_name: Name, value: float, association=GLOBAL_PARAMETER) -> bool` (from summary only)
   - `update_material_instance(instance: MaterialInstanceConstant) -> None` (from summary only)
   - `recompile_material(material: Material) -> Array[str]` (from summary only)

   The verbatim text was cut off at 39,868 of 71,506 characters, so the four entries marked "from summary only" were not checked against the page text.

9. **SkeletalMesh**: `get_bounds() -> BoxSphereBounds` is present ("Get the extended bounds of this mesh").

10. **InterchangeGenericMeshPipeline** (all bool unless noted):
    - Collision: `collision`, `fallback_collision_type` (`InterchangeMeshCollision`), `import_collision` (deprecated, use `collision`), `import_collision_according_to_mesh_name`, `one_convex_hull_per_ucx`, `force_collision_primitive_generation`.
    - Nanite: `build_nanite`, `nanite_triangle_threshold` (int64).
    - Lightmap UVs: `generate_lightmap_u_vs`, `src_lightmap_index` (int32), `dst_lightmap_index` (int32), `min_lightmap_resolution` (int32).
    - Import toggles: `import_static_meshes`, `import_skeletal_meshes`, `import_geometry_caches`, `import_morph_targets`, `import_vertex_attributes`.
    - Physics asset: `create_physics_asset`, `physics_asset` (`PhysicsAsset`).
    - Other properties: `apply_constant_topology_optimizations`, `auto_compute_lod_screen_sizes`, `bone_influence_limit` (int32), `build_reversed_index_buffer`, `build_scale3d` (Vector), `combine_skeletal_meshes_behavior`, `combine_static_meshes` (deprecated), `combine_static_meshes_behavior`, `compressed_position_precision` (float), `compressed_texture_coordinates_number_of_bits` (int32), `distance_field_replacement_mesh`, `distance_field_resolution_scale` (float), `flatten_tracks`, `frame_end` (int32), `frame_start` (int32), `generate_distance_field_as_if_two_sided`, `lod_group` (Name), `lod_screen_sizes` (Array[float]), `max_lumen_mesh_cards` (int32), `merge_morph_targets_with_same_name`, `morph_threshold_position` (float), `motion_vectors`, `one_convex_hull_per_ucx`, `optimize_index_buffers`, `override_time_range`, `skeletal_mesh_import_content_type`, `store_imported_vertex_numbers`, `support_face_remap`, `threshold_position`, `threshold_tangent_normal`, `threshold_uv` (all float), `update_skeleton_reference_pose`, `use_high_precision_skin_weights`.

11. **AssetImportTask**:
    - Properties: `async_`, `automated`, `destination_name` (str), `destination_path` (str), `factory` (Factory), `filename` (str), `imported_object_paths` (Array[str]), `options` (Object), `replace_existing`, `replace_existing_settings`, `result` (deprecated, use `get_objects()`), `save`.
    - `get_objects() -> Array[Object]`, no parameters. Also present: `is_async_import_complete() -> bool`.
