#!/usr/bin/env python3
"""Applies the done rule (docs/adr/0006) to a loop log and the reviewer findings it points at.

Usage: done-rule.py <loop.md>

Prints `verdict: <word>` first, then `reason:`, `direction:` and `open:` lines. Verdicts:
  build      an unchecked direction remains
  review     no review yet, or work happened since the last one
  repeat     the last review was malformed; run it again once
  fix        the last review has a 0 or a 1, or check or target is not met: add the `direction:` lines
  escalate   a 0 or 1 is stuck with over a quarter of the budget left: add the `direction:` lines as
             `[hard]` directions for a Fable builder (once; stuck again after that ends the run)
  confirm    one reviewer found every criterion at 2; run the hand-off reviewer
  done       two reviewers, every criterion at 2, check and target met
  done-open  the run ends with the `open:` lines as open items (a 0 or 1 that survived two fixes,
             the same findings twice, or a review unreadable twice, after an escalation or with a
             quarter of the budget or less left)
`LOOP_NOW` (epoch seconds) overrides the clock for tests.
Exit 1 when the log cannot be read. Format: skills/orchestration/creative-loop/references/review.md.
"""
import os
import re
import sys
import time
from datetime import datetime, timezone

FIXES_BEFORE_OPEN = 2  # a 0 or 1 present in this many fix attempts plus the review that found it is stuck
FINDING = re.compile(r"^([A-Za-z][A-Za-z0-9_-]*) \| ([012]) \| ([^|]+?) \| ([^|]+?) \| (.+)$")
REVIEW_LINE = re.compile(r"^- \d+ \S+ review:.* findings ")
ESCALATE_ABOVE_FRACTION_LEFT = 0.25  # stuck work goes to a Fable builder only while over a quarter of the budget is left
FABLE_CYCLE = re.compile(r"model fable", re.IGNORECASE)


def header(text, key):
    match = re.search(r"^" + key + r": *(.+)$", text, re.MULTILINE)
    return match.group(1).strip() if match else ""


def epoch(iso):
    return datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp()


def budget_left(text, cycles_done):
    """Fraction of the budget left, 0 to 1, or None when the log has no budget the rule can read."""
    budget = header(text, "Budget")
    by_cycles = re.match(r"(\d+) cycles?$", budget)
    if by_cycles:
        total = int(by_cycles.group(1))
        return max(0.0, (total - cycles_done) / total) if total else None
    ends = re.search(r"ends (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ)", budget)
    try:
        start, end = epoch(header(text, "Started")), epoch(ends.group(1))
    except (AttributeError, ValueError):
        return None
    now = float(os.environ.get("LOOP_NOW") or time.time())
    return max(0.0, (end - now) / (end - start)) if end > start else None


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


def below_two(record):
    """Every criterion not yet met: a 0 (defect) or a 1 (partly met) is open work while time is left."""
    return {c: f for c, f in record["findings"].items() if f[0] < 2}


def describe(criterion, finding):
    return f"{criterion} ({finding[1]}, {finding[2]}): {finding[3]}"


def decide(text, base):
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
        return "done-open", ["review unreadable twice: " + records[-1]["path"]], []
    if trailing_bad == 1:
        return "repeat", ["the last review did not follow the findings format; run it once more"], []
    if not valid:
        return ("build", ["a direction is unchecked"], []) if unchecked else ("review", ["no review yet"], [])

    latest, previous = valid[-1], (valid[-2] if len(valid) > 1 else None)
    latest_open = below_two(latest)
    if latest_open:
        stuck = []
        for criterion in latest_open:
            streak = 0
            for record in reversed(valid):
                if criterion not in below_two(record):
                    break
                streak += 1
            if streak > FIXES_BEFORE_OPEN:
                stuck.append(criterion)
        same_twice = previous is not None and {
            (c, f[0], f[1], f[2]) for c, f in latest_open.items()
        } == {(c, f[0], f[1], f[2]) for c, f in below_two(previous).items()}
        if stuck or same_twice:
            since_previous = cycles[previous["index"] + 1:latest["index"]] if previous else []
            escalated = any(FABLE_CYCLE.search(line) for line in since_previous)
            left = budget_left(text, len(cycles))
            if not escalated and left is not None and left > ESCALATE_ABOVE_FRACTION_LEFT:
                return "escalate", ["stuck with over a quarter of the budget left; send it to a Fable builder"], [
                    describe(c, f) for c, f in latest_open.items()]
            why = "survived two fixes" if stuck else "same findings twice in a row"
            return "done-open", [f"{describe(c, f)} [{why}; findings {latest['path']}]" for c, f in latest_open.items()], []
    if unchecked:
        return "build", ["a direction is unchecked"], []
    if any(not REVIEW_LINE.match(line) for line in cycles[latest["index"] + 1:]):
        return "review", ["work happened since the last review"], []
    directions = [describe(c, f) for c, f in latest_open.items()]
    if not latest["check"]:
        directions.append("check: make every feature pass its check")
    if not latest["target"]:
        directions.append("target: bring the piece inside the brief's target")
    if directions:
        return "fix", ["a 0 or 1, an unmet check or an unmet target remains"], directions
    if latest["reviewers"] < 2:
        return "confirm", ["every criterion at 2 with one reviewer; run the hand-off reviewer"], []
    return "done", ["two reviewers, every criterion at 2, check and target met"], []


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: done-rule.py <loop.md>")
    try:
        text = open(sys.argv[1], errors="replace").read()
    except OSError as error:
        sys.exit(f"done-rule: {error}")
    verdict, reasons, items = decide(text, os.path.dirname(os.path.abspath(sys.argv[1])))
    print(f"verdict: {verdict}")
    if verdict == "done-open":
        print("reason: the run ends with open items")
        for item in reasons:
            print(f"open: {item}")
        return
    for reason in reasons:
        print(f"reason: {reason}")
    for item in items:
        print(f"direction: {item}")


if __name__ == "__main__":
    main()
