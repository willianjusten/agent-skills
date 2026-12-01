# three.js on WebGPURenderer

Stack reference for `piece-build` when the adapter's `stack` is `three-webgpu`. The repo's own docs win where they differ.

## Renderer

- Import from `three/webgpu` and `three/tsl`, never bare `three`. `WebGPURenderer` falls back to WebGL 2 by itself; call `await renderer.init()` before the first render.
- Shaders and materials are TSL node materials, never GLSL, `ShaderMaterial` or `onBeforeCompile`. Writing them is the `three-tsl` skill's job: load it before touching a material, post effect or procedural visual.
- Check the installed three version in the lockfile (or the import map in a single HTML file) before using an API; the node and TSL surface moves between releases. Current API: `https://threejs.org/llms.txt` and the TSL wiki on `https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language`.
- One renderer, one resize handler, one animation loop (`renderer.setAnimationLoop`). In demo mode draw once at the frozen time and do not start the loop.

## Look and effects

- Declare every light, fog, tone value and palette colour in one place and apply it from there; do not scatter them through the render code.
- A tunable number is a named constant or a parameter, not a literal in the middle of a function.
- A full-screen effect is a node-based post pass or a screen-covering quad that holds at any camera and aspect.
- Build a hard effect alone first, then port it into the piece.

## Perf habits

- The brief's budget is the gate. Measure with the browser performance panel or the frame time the `shot` run reports, not a second frame counter.
- Steady comes before rich: a steady frame rate wins over detail, and anything expensive is built or compiled up front or spread over frames, never in one frame mid-flight.
- A capable machine never gets worse: revert a change that looks worse or runs slower on a fast machine, and add no quality rule driven by measured frame time (a false trigger steps a capable machine down for the whole visit).
- Spend geometry, not shaders: triangles are cheap detail, a new material is a new pipeline. Count pipelines before and after any material change.
- Keep a list of ideas tried and rejected with the measurement, so the next run does not retry them.
- Reuse geometries and materials, instance repeated meshes, allocate nothing per frame, load heavy modules on demand.

## Upstream skills

If installed, reach for these by role instead of restating them. Each is optional; the fallback is in brackets.

- General three.js performance and review rules: `three-best-practices` [fallback: the perf habits above and `https://threejs.org/docs/`].
- Profiling a slow scene or game: `optimize-threejs-games` [fallback: the browser performance panel].
- Post-processing, bloom, exposure and grading: `threejs-bloom` and `threejs-exposure-color-grading` [fallback: three.js post-processing examples].
- Procedural materials: `threejs-procedural-materials` [fallback: the TSL wiki].

If an upstream skill assumes GLSL or bare `three`, translate it to TSL and `three/webgpu`.
