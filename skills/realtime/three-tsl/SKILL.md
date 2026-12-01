---
name: three-tsl
description: Writes shaders and materials with three.js TSL (Three Shading Language) node materials instead of GLSL. Use when authoring or editing a shader, material, post-processing effect or procedural visual in a three.js WebGPURenderer project, or when tempted to write GLSL, ShaderMaterial or onBeforeCompile.
metadata:
  scope: personal
---

# Three TSL

Training data skews to GLSL. TSL is a node graph built in JavaScript that compiles to WGSL or GLSL, so one effect runs on WebGPU and on the WebGL 2 fallback.

## Steps

1. **Read the sources.** Fetch the TSL wiki page (`https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language`), `https://threejs.org/llms.txt` and `https://threejs.org/docs/llms-full.txt`, plus the TSL examples linked from them. Return to them whenever you are unsure of a node name; do not guess from GLSL habit. To confirm a function exists in the installed three version, grep the installed `three` package in `node_modules` (its `src/nodes/` TSL exports) before the web docs. Done when each node and function you plan to use appears in the docs or in an existing effect of the repo.
2. **Read a working effect in the repo.** Find one TSL material in the repo (grep for `three/tsl` and `NodeMaterial`) and copy its shape: imports from `three/webgpu` and `three/tsl`, a node material, uniforms updated from the frame or render function. With none, start from the smallest example in the docs. Done when you can say which uniform carries time and where the frame function sets it.
3. **Write the effect as a graph.**
   - Use `three/webgpu` node materials (`MeshBasicNodeMaterial`, `MeshStandardNodeMaterial`, ...) and assign nodes to `colorNode`, `positionNode`, `emissiveNode` and the other node slots.
   - Express maths with node functions and operators (`.mul`, `.add`, `mix`, `smoothstep`, `uv()`, `uniform()`), not string shaders.
   - Use `Fn` for reusable chunks and `uniform` for values the JS side changes. Type `Fn` and `Loop` params with `Node<'float'>` or `Node<'vec2'>` from `three/webgpu` instead of casting.
   - For an effect that fills the screen, build the colour from centred coordinates (UV minus 0.5, scaled by the aspect ratio) so shapes stay round at any aspect, and cover the whole viewport; do not draw on a sized plane. Check the shot for empty bands at the edges.
   - Never use `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile` or GLSL strings.
4. **Keep it deterministic.** Time comes from one time uniform, set by the app's frame function, so a seeked frame renders the same image. No `Math.random` or clock reads feeding uniforms.
5. **Name the magic numbers** as constants and expose tunables through the repo's tuning pane if it has one (else one object of named constants), so a human can retune without a rewrite.
6. **Build it alone first** on a route or page of its own, then port into the main app. Done when the effect renders with no console errors on WebGPU and with `navigator.gpu` hidden (the WebGL 2 fallback).
7. **Prove it with captures.** Shoot the frames that show the effect at fixed times and compare them with the last accepted captures where the repo keeps them. Changing a shader changes the pixels: a human reviews the new captures before they replace the references; a subagent accepts only when the task explicitly allows it and after viewing every capture, and records what was accepted in the report. Open questions go in the piece's `DECISIONS.md` (create it if missing).

If installed, the `threejs-procedural-materials` and `threejs-visual-validation` skills cover advanced materials and fixed-view validation; without them, the steps above are enough.

## Pitfalls

- Node API names change between three.js releases; check the installed version before trusting a snippet from memory or a blog.
- Compute and storage-buffer features need WebGPU and do not run on the WebGL 2 fallback; keep a fallback path or leave them out.
- Type errors on node chains usually mean a missing conversion (`float()`, `vec3()`); fix the type, do not cast to `any`.
- Many extra texture samples or loop iterations show up first on the mobile profile; when the piece targets phones, shoot and time it at a phone viewport.
