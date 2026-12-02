# The session orchestrates, role agents do the work

Status: accepted. Replaces point 1 of [0002](0002-thin-loop.md). Points 2 and 4 replaced by [0008](0008-small-steps-in-the-session.md).

## Context

0002 put the whole run in one agent, in the user's session, because the earlier multi-agent flow was invisible for hours and fragile. That fixed visibility but not cost: the loop never resets its context. On the site build, long context was 78% of a bill of about $1,009, and one overnight run grew by 50 to 130K tokens per iteration. A Stop hook cannot clear context; only a fresh subagent starts small.

## Decision

1. **The user's session is the orchestrator.** It holds the loop log, hands out directions, looks at every shot itself and commits. It stays visible and steerable, as 0002 required.
2. **Each direction is built by a fresh builder.** Role agents are files, each with its model set in the file: builder and reviewer on the standard model, scout (search and reading) and merger on the small one. The strongest model is used for ideation, art direction and the brief, and as an escalation for a direction marked hard at planning or failed twice by a builder.
3. **Small hand-offs both ways.** A builder gets the direction, the paths of the brief and the art direction (one page each), the adapter and the last hand-back note. It returns at most 15 lines: what changed, the commit, the shot paths, open problems. The orchestrator never reads a builder's transcript.
4. **One builder at a time by default.** Parallel builders run only for directions the orchestrator marks independent, each in its own worktree, merged by the merger. A single-file piece is always serial.
5. **Something is on screen early, then after every direction.** The first direction is always a running scene with the hero subject (for an experiment, the hero visual moving), shown as a shot within about 15 minutes. Every later direction ends in a new shot in the log.

## Considered options

- **Keep one agent and lower the compaction window.** Cheaper to do, but compaction still rewrites context several times a night and loses detail.
- **The old background multi-agent run.** Rejected again for the reasons in 0002. The difference here is that the session owns the log and the eyes, builders never run unseen in parallel on one worktree, and rule 5 bounds the time to a first visible result.

## Consequences

- Speed is a rule, not a hope: rule 5 is what stops this from repeating the hours-long silence of the first harness.
- Model choice lives in the agent files, because a subagent type can ignore the session's subagent model setting.
- Cost is reported per role at hand-off and gates nothing. Time is a run's only ceiling.
