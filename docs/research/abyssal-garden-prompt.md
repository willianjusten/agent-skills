# Source note: the abyssal-garden prompt

Source: the `prompt.txt` of Noniv's abyssal-garden repository on GitHub (MIT licensed). Read for the shape of its sections, not copied: the run contract in `docs/adr/0007-run-contract-and-check-in-policy.md` borrows the structure only.

## What the prompt is

About 34 lines that fully specify a run of a WebGPU underwater scene. It names no engine to use (it forbids Three.js and Babylon.js) and has these sections, in this order.

| Section | What it holds |
| ------- | ------------- |
| Priorities | Three goals ranked for conflicts: visual quality, stable frame pacing at the target spec, small bundle size |
| Constraints | Rules of the piece: no engines, everything procedural with no texture or model files, one self-contained file, zero per-frame allocations |
| Target | A named platform and resolution, and a budget: average GPU frame time of 11 ms or less and no frame over 16.7 ms in a scripted 60-second fly-through |
| Scene | The content, as a list of things to see |
| Controls | Input to action |
| Verification | A blind visual critic (a separate agent that sees only renders, from six fixed camera poses plus a short recording) and a performance log from GPU timestamp queries (average, 99th percentile, max) |
| Done when | Both verification gates pass, with the named deliverables |

## What the brief takes from it

- Ordered priorities, three at most, ranked for when they conflict.
- Rules of the piece, including how assets are made.
- A target that is a frame budget on a named device, here widened to draw calls, triangles and texture memory because the prompt gives no counts.
- Review views: fixed named poses, shot the same way each time.
- A done condition a script can confirm.

## What it does not take

- The WebGPU and no-engine stance: the stack is a brief decision, not inherited.
- The single-file deliverable and the zero-allocation rule: both belong to that piece, not to the contract.
