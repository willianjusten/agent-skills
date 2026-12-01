---
name: brief
description: Writes a one-page BRIEF.md for a game or animated experiment before any code, with promise, pillars, loop or treatment, screens, Not this list, done condition, cut list, a feature list with a check per feature, demo mode, look direction and a run contract (directions labelled AFK or HITL, rules of the piece with the stack, up to three priorities, review views, a target and run rules). Use when starting a game or creative experiment, when scope is unclear, when asked for a brief, GDD, treatment, pillars, cut list or feature list, or when agents keep drifting to default looks.
metadata:
  scope: personal
  uses: game-design
---

# Brief

One page that tells every agent what to build, what not to build and how to know it is done. Engine-neutral except the stack line of the run contract.

## Steps

1. **Read the input.** Take the idea or an approved `PITCH.md` as given; read any existing `BRIEF.md` or `AGENTS.md` in the target folder and extend it. Infer the mode: game (has failure and a loop) or experiment (a feeling and a response to input). Ask only what you cannot infer: who plays or watches, on what device, for how long, with or without sound. Done when you can state the idea in two sentences.
2. **Write the brief.** Use [references/brief-template.md](references/brief-template.md) and save `BRIEF.md` in the app's folder. Every section gets content; a section you cannot fill becomes a question to the user, and a section that does not apply to the mode says `n/a`. Done when no placeholder text remains and it fits one page (at most 90 lines).
3. **Check the testable parts.**
   - Pillars: three at most, each checkable against a decision.
   - Loop (games): one line naming what the player does, what the game answers and why they do it again, plus a goal at each of three time scales (`game-design` `references/loop.md` rules 1 and 3).
   - Screens: every screen has exactly one primary action and asks one decision; what is shown at once is at most 5 named items, and the rest (settings, controls list, stats, help) sits behind a button or submenu. Locked items are hidden until available, and each row says where controls help lives. A screen with two decisions, two primary actions, a wall of text or no controls help location is rewritten.
   - Not this: five or more concrete items, each checkable by looking at a frame.
   - Done condition: a statement a script or a screenshot can confirm, not "feels good".
   - Cut list: ordered, first cut first.
   - Feature list: every promised feature has a check, written as a lab `pnpm check <app>` line or a sentence a scripted run can assert from a fresh start, and names the screen it is shown on and what it displaces there. A feature with no check is not a feature yet; one that only adds to a full screen is cut or moved.
   - Demo mode: what the app does with no input, so a recorder sees a full loop.
   - Run contract ([references/brief-template.md](references/brief-template.md), last section): ask for it unless the input is already a contract (priorities, constraints, target, content and a done condition all present; then keep its sections and fill only the missing ones).
     - Next directions: a plain ordered markdown list (`1. [AFK] ...`), one per line, most valuable first, no nested bullets, each labelled `[AFK]` (the run completes it alone) or `[HITL]` (the user's eye decides it). A loop reads this list line by line.
     - Stack: a decision with a recommended answer and one reason, chosen from what the piece needs (2D or 3D, DOM or canvas, size, assets). Nothing defaults to three.js; "plain DOM and CSS" or "canvas 2D" are valid answers. The stack reference it names (for example `three-webgpu`) is what the adapter's `stack` field holds.
     - Priorities: three at most, ordered for when they conflict.
     - Review views: named, fixed poses or screens, six at most.
     - Target: a frame budget (average and worst, device, size) plus draw calls, triangles and texture memory ceilings; `n/a` for the last three when the piece has no 3D.
     - Run rules: time ceiling, check-in policy (`gates`, `never`, `each`) and what the run may never do.
   Done when each item passes.
4. **Hand over.** Show the promise, Not this, cut list and feature list first and ask for approval or changes. Do not start building. Done when the user has approved or listed changes; then rewrite the sections they touch.

## Rules

- Follow the repo's file names if it already names them differently.
- A frame of an experiment is a function of time and input only; say so when it is to be recorded or compared.
- No marketing prose; keep to what an agent needs.
- Look direction names the look in words and hex roles (three to six colors); a named-looks list is optional and, when present, one line per look with the one to start from marked.
