#!/usr/bin/env python3
"""Applies the done rule (docs/adr/0006, 0008, 0010 and 0011) to a loop log and the reviewer findings it points at.

Usage: done-rule.py <loop.md>

Prints `verdict: <word>` first, then `reason:`, `direction:`, `open:` and `polish:` lines. Verdicts:
  build      an unchecked direction remains
  review     no review yet, or work happened since the last one
  repeat     the last review was malformed; run it again once
  fix        the last review has a 0 or a fixable 1, or check or target is not met: add the `direction:` lines
  fable      a 0 survived two Opus fix rounds: its `direction:` line ends in [hard] and goes to a Fable builder
  confirm    one reviewer found no 0 and nothing left to fix; run the hand-off reviewer
  done       two reviewers, no 0 and nothing left to fix, check and target met
  done-open  the run ends with the `open:` lines as open items (a 0 still there after its Fable
             builder, a 0 that needs Fable past the Fable cap, or a review unreadable twice)
The Fable cap is one Fable builder per hour of `Budget:` (at least one); a cycle line naming
`model fable` counts as one.
A 1 is fixable once: a 1 already below 2 at the previous review, or any 1 once REVIEW_CAP reviews
have run, is a `polish:` line for the human instead of a direction.
Exit 1 when the log cannot be read. Format: skills/orchestration/creative-loop/references/review.md.
"""
import os
import re
import sys

OPUS_ROUNDS = 2  # fix rounds a 0 gets from the session or Opus before it goes to Fable
FINDING = re.compile(r"^([A-Za-z][A-Za-z0-9_-]*) \| ([012]) \| ([^|]+?) \| ([^|]+?) \| (.+)$")
REVIEW_LINE = re.compile(r"^- \d+ \S+ review:.* findings ")
REVIEW_CAP = 3  # after this many reviews a 1 is left to the human as polish
BUDGET_HOURS = re.compile(r"^Budget: (\d+(?:\.\d+)?) hours?\b", re.M)


def fable_cap(text):
    match = BUDGET_HOURS.search(text)
    return max(1, int(float(match.group(1)))) if match else 1


def section_lines(text, name):
    lines, inside = [], False
    for line in text.splitlines():
        if line.startswith("## "):
            inside = line == "## " + name
            continue
        if inside:
            lines.append(line)
    return lines


def parse_findings(path):
    """Return {id: (score, view, region, sentence)} or None when the file is malformed."""
    try:
        raw = open(path, errors="replace").read()
    except OSError:
        return None
    found = {}
    for line in raw.splitlines():
        line = line.strip()
        if not line or line.startswith("```"):
            continue
        match = FINDING.match(line)
        if not match or match.group(1) in found:
            return None
        found[match.group(1)] = (int(match.group(2)), match.group(3), match.group(4), match.group(5))
    return found or None


def merge(reviews):
    """The lower value wins per criterion; on a tie the first reviewer's line stays."""
    merged = {}
    for review in reviews:
        for criterion, finding in review.items():
            if criterion not in merged or finding[0] < merged[criterion][0]:
                merged[criterion] = finding
    return merged


def read_reviews(cycle_lines, base):
    """One record per review line: findings (merged, or None when malformed), reviewers, check, target."""
    records = []
    for index, line in enumerate(cycle_lines):
        if not REVIEW_LINE.match(line):
            continue
        field = lambda key: (re.search(key + r" ([^;]+)", line) or [None, ""])[1].strip()
        paths = [p.strip() for p in field("findings").split(",") if p.strip()]
        parsed = [parse_findings(os.path.join(base, p)) for p in paths]
        valid = bool(paths) and all(p is not None for p in parsed)
        records.append({
            "index": index,
            "findings": merge(parsed) if valid else None,
            "reviewers": len(paths),
            "check": field("check") == "PASS",
            "target": field("target") == "PASS",
            "path": ",".join(paths),
        })
    return records


def scored(record, value):
    return {c: f for c, f in record["findings"].items() if f[0] == value}


def describe(criterion, finding):
    return f"{criterion} ({finding[1]}, {finding[2]}): {finding[3]}"


def split_ones(valid):
    """The latest review's 1s as (fixable, polish): a 1 gets one fix round, and none after REVIEW_CAP reviews."""
    ones = scored(valid[-1], 1)
    if len(valid) >= REVIEW_CAP:
        return {}, ones
    previous = valid[-2]["findings"] if len(valid) > 1 else {}
    fixable = {c: f for c, f in ones.items() if previous.get(c, (2,))[0] == 2}
    return fixable, {c: f for c, f in ones.items() if c not in fixable}


def decide(text, base):
    """Return (verdict, reasons, directions, polish)."""
    cycles = [line for line in section_lines(text, "Cycles") if line.startswith("- ")]
    unchecked = [line for line in section_lines(text, "Directions") if line.startswith("- [ ]")]
    records = read_reviews(cycles, base)
    valid = [r for r in records if r["findings"] is not None]

    trailing_bad = 0
    for record in reversed(records):
        if record["findings"] is not None:
            break
        trailing_bad += 1
    if trailing_bad >= 2:
        return "done-open", ["review unreadable twice: " + records[-1]["path"]], [], []
    if trailing_bad == 1:
        return "repeat", ["the last review did not follow the findings format; run it once more"], [], []
    if not valid:
        return ("build", ["a direction is unchecked"], [], []) if unchecked else ("review", ["no review yet"], [], [])

    latest = valid[-1]
    zeros = scored(latest, 0)
    fixable, polish_ones = split_ones(valid)
    polish = [describe(c, f) for c, f in polish_ones.items()]
    streaks = {}
    for criterion in zeros:
        streaks[criterion] = 0
        for record in reversed(valid):
            if criterion not in scored(record, 0):
                break
            streaks[criterion] += 1
    fable_used = sum("model fable" in line for line in cycles)
    past_fable = [c for c, n in streaks.items() if n > OPUS_ROUNDS + 1]
    needs_fable = [c for c, n in streaks.items() if n == OPUS_ROUNDS + 1]
    over_cap = needs_fable and fable_used + len(needs_fable) > fable_cap(text)
    if past_fable or over_cap:
        why = "still a 0 after its Fable builder" if past_fable else "needs Fable past the Fable cap"
        return "done-open", [f"{describe(c, f)} [{why}; findings {latest['path']}]" for c, f in zeros.items()], [], polish
    if unchecked:
        return "build", ["a direction is unchecked"], [], polish
    if any(not REVIEW_LINE.match(line) for line in cycles[latest["index"] + 1:]):
        return "review", ["work happened since the last review"], [], polish
    directions = [describe(c, f) + (" [hard]" if c in needs_fable else "") for c, f in {**zeros, **fixable}.items()]
    if not latest["check"]:
        directions.append("check: make every feature pass its check")
    if not latest["target"]:
        directions.append("target: bring the piece inside the brief's target")
    if needs_fable:
        return "fable", ["a 0 survived two Opus fix rounds; its [hard] direction goes to one Fable builder"], directions, polish
    if directions:
        return "fix", ["a 0, a fixable 1, an unmet check or an unmet target remains"], directions, polish
    if latest["reviewers"] < 2:
        return "confirm", ["no 0 and nothing left to fix with one reviewer; run the hand-off reviewer"], [], polish
    return "done", ["two reviewers, no 0 and nothing left to fix, check and target met"], [], polish


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: done-rule.py <loop.md>")
    try:
        text = open(sys.argv[1], errors="replace").read()
    except OSError as error:
        sys.exit(f"done-rule: {error}")
    verdict, reasons, items, polish = decide(text, os.path.dirname(os.path.abspath(sys.argv[1])))
    print(f"verdict: {verdict}")
    if verdict == "done-open":
        print("reason: the run ends with open items")
        for item in reasons:
            print(f"open: {item}")
    else:
        for reason in reasons:
            print(f"reason: {reason}")
        for item in items:
            print(f"direction: {item}")
    for item in polish:
        print(f"polish: {item}")


if __name__ == "__main__":
    main()
