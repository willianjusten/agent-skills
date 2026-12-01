# Game Feel

Gives every gameplay event a sound and a visible reaction, and checks the list with a test.

## What It Does

```mermaid
flowchart LR
  A[Diagnose: response, clarity, satisfaction] --> B[List events and event map]
  B --> C[Pick feedback]
  C --> D[Mixer rows and music]
  D --> E[Wire once]
  E --> F[Check and listen]
```

## Usage

```text
The game works but feels flat, add juice
Add sound effects to every event in the game
Add screen shake and hit-stop when the player gets hit
The playtest says an event has no sound wired, fix it
```

## Output

- An event map in code and a `sounds.ts` of mixer rows, recipes and a music pattern; the repo's check verifies them. The audio module is a folder in the skill, copied into the game.

## FAQ

- Where do sounds come from? Synth recipes in the skill's `audio/` module, copied into your game, no sample files.
- Where do I start? Diagnose first: response, then clarity, then satisfaction.
- Can an event have no sound? Only as a recorded decision in the map.
