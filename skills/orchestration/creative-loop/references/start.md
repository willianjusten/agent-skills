# Starting a run: branch, scaffold, log

Detail for steps 2 to 4 of the skill. The commands named here are the adapter's fields ([adapter.md](adapter.md)).

## Run branch

- **The piece exists** (no `scaffold`) and the current branch is not the default one: work in place on that branch and log `Default: running on <branch>`.
- **Otherwise:** from the repo, `git worktree add -b loop/<app> <repo-parent>/<repo-dirname>-<app> HEAD`, then the adapter's `install` in the worktree.
- **Empty folder with no adapter:** there is no repo yet, so the scaffold makes the branch.

## Scaffold

- **With a `scaffold` command** (`piece-build` has the rules): run it in the worktree, copy the brief to the adapter's `brief` path, commit the scaffold.
- **With none:** the piece exists; go straight to the check.
- **Empty folder with no adapter:**
  1. Pick the starter from the brief's `Stack` line: `single-html` for one file with no install, else `vite-piece`. Log the choice and its reason as a default.
  2. Run `scripts/scaffold-piece.sh --starter <name> --profile <profile> --brief <brief path> --stack <stack>` in the folder. It copies the starter from `piece-build` through its `copy-starter.sh` (latest stable versions, saved exact; it stops with a message when the npm registry is unreachable), writes `.claude/creative.json`, makes the folder a git repo and dry-runs install, check, shot and record, so a failing command shows now, not mid-run.
  3. Commit the scaffold, adapter and brief as the root commit, then `git switch -c loop/<app>` in place. No worktree is needed: the folder is new.

  A single-HTML piece gets no `package.json`; its shot script runs from the shared tool cache in the home folder.

When a command takes `{url}`, reuse the dev server already answering there, else start the adapter's `dev` in the background.

## Log and marker

Build the direction list first ([directions.md](directions.md)): the brief's own list needs nothing; GitHub issues or `.scratch/` tickets go in as `--directions-from <file>`. Mark a direction `[big]` when it is a separable module of more than about 15 minutes.

Then, from the folder your session started in:

```bash
scripts/start-run.sh --app-dir <the brief's folder in the run folder> --budget <budget> --mode <mode> --ask <policy> --builders <n> --title <title> [--directions-from <file>]
```

It fills `LOOP.md` (header, directions), writes `.loop-active` in the session's folder and ignores `.loop-active*`. How the marker is bound to the session: [loop-log.md](loop-log.md), Active run. Commit `LOOP.md`, and `.gitignore` when the script changed it.
