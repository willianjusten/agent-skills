# One approval before the run, then a check-in policy

Status: accepted.

## Context

Runs are attended in the day and unattended overnight. A question asked mid-run at night leaves the run idle until morning. The loop had two modes and a prompt rule ("never wait, take the default"), which is a habit and not a guarantee, and it could not say which decisions truly need the user's eye.

## Decision

1. **A run contract, approved once.** The brief ends with it: the ordered directions; the rules of the piece (stack, asset rule, what is out of scope); up to three priorities ordered for when they conflict; the review views and the target; and the run rules (time ceiling, check-in policy, what the run may never do). After that approval nothing else is asked unless the contract says so. An unattended run takes the recommended contract and logs it.
2. **Directions are labelled AFK or HITL**, in Matt Pocock's terms. HITL means the user's eye decides it.
3. **One run setting, `--ask`:**
   - `gates`: ask only at HITL directions, with a notification. Default when attended.
   - `never`: do AFK directions first; for a HITL direction build the recommended option and log the question with the assumed answer. Default overnight.
   - `each`: show the shot and ask after every direction.
4. **`never` is enforced by a hook**, which answers any question the model still tries to ask with the recommended option.
5. **A later answer is a new direction.** The user's reply to a logged question is applied on the next cycle or the next run.
6. **A structured prompt is a contract.** Input that already has priorities, constraints, a target, content and a done condition is used as the contract; only missing sections are filled, and ideation is skipped.

## Considered options

- **Matt's strict HITL**, where the agent never stands in for the human. Rejected for `never`: in visual work a wrong guess costs one direction and is seen in the morning video, while a skipped direction leaves the piece incomplete.
- **A question timeout** (ask, wait, then default). No tool offers it, and it still wastes the wait.

## Consequences

- The contract sections follow the prompt of Noniv's abyssal-garden (MIT), which showed that a whole contract fits in about 34 lines; the source note is in `docs/research/`.
- The brief and the art direction are capped at one page each, and a test asserts it.
