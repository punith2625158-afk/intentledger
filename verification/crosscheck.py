"""Cross-check the shipped JavaScript engine against independent Python semantics.

Run from any directory with Python 3.10+ and Node.js 20+:
    python3 verification/crosscheck.py
"""
import itertools
import json
from pathlib import Path
import subprocess

from policy_oracle import audit, minimum_repair_cost, repair_is_valid

ROOT = Path(__file__).resolve().parents[1]
NODE = """
const fs = require('node:fs');
const {simulate, repair} = require('./dist/engine.js');
const cases = JSON.parse(fs.readFileSync(0, 'utf8'));
const out = cases.map(([plan, allowed, goal]) => {
    const r = simulate(plan, allowed, goal);
    return {status: r.status, met: r.met,
        visible: r.frames.map(f => f.visible.flatMap((v,i) => v ? [i] : [])),
        exposures: r.violations.map(v => [v.file, v.step]),
        repaired: repair(plan,allowed,goal)};
});
process.stdout.write(JSON.stringify(out));
"""


def cases():
    plans = [p for n in range(4) for p in itertools.product(range(11), repeat=n)]
    plans += [(1, 3, 4, 5), (3, 1, 4, 3, 5),
              (0, 1, 2, 3, 4, 8, 3, 9, 5, 4),
              (6,) * 10, (3, 1, 8, 4, 3, 2, 9, 5, 4, 0)]
    for plan in plans:
        for allowed in itertools.product((False, True), repeat=3):
            for goal in range(3):
                yield plan, allowed, goal


def main():
    count = unsafe = final_only_misses = goal_misses = 0
    batch = []
    for case in cases():
        plan, allowed, goal = case
        reference = audit(plan, allowed, goal)
        if reference.status == "Blocked":
            unsafe += 1
            if all(allowed[i] for i in reference.visible[-1]):
                final_only_misses += 1
                goal_misses += int(reference.met)
        batch.append(case)
        if len(batch) == 512:
            count += verify_batch(batch)
            batch.clear()
    count += verify_batch(batch)
    print(f"{count:,} synthetic cases: exact status, goal, visibility, exposure intervals and minimum repair validity agree.")
    print(f"Blocked: {unsafe:,}; final-state privacy alone misses {final_only_misses:,}; "
          f"final-state privacy plus goal delivery misses {goal_misses:,}.")


def verify_batch(batch):
    if not batch:
        return 0
    result = subprocess.run(["node", "-e", NODE], cwd=ROOT,
                            input=json.dumps(batch), text=True, capture_output=True,
                            check=True, timeout=60)
    observed = json.loads(result.stdout)
    if len(observed) != len(batch):
        raise AssertionError("JavaScript returned the wrong number of results")
    for (plan, allowed, goal), js in zip(batch, observed):
        reference = audit(plan, allowed, goal)
        expected = (reference.status, reference.met, reference.visible, reference.exposures)
        actual = (js["status"], js["met"],
                  tuple(map(tuple, js["visible"])), tuple(map(tuple, js["exposures"])))
        cost = minimum_repair_cost(plan, allowed, goal)
        if expected != actual or not repair_is_valid(plan, js["repaired"], allowed, goal, cost):
            raise AssertionError(f"Mismatch: {plan=}, {allowed=}, {goal=}, {expected=}, {js=}, {cost=}")
    return len(batch)


if __name__ == "__main__":
    main()
