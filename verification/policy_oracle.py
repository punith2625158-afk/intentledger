"""Independent, bounded reference checker for IntentLedger's fictional workspace.

No browser, network, third-party package or external AI service is required.
This is an executable policy model, not enforcement on real storage.
"""
from dataclasses import dataclass
from itertools import combinations
import json
import sys

FILES = frozenset(range(3))
MAX_STEPS = 10


@dataclass(frozen=True)
class Audit:
    status: str
    met: bool
    visible: tuple
    exposures: tuple


def _validate(plan, allowed, goal):
    if (not isinstance(plan, (list, tuple)) or len(plan) > MAX_STEPS
            or any(type(a) is not int or not 0 <= a <= 10 for a in plan)
            or not isinstance(allowed, (list, tuple)) or len(allowed) != 3
            or any(type(flag) is not bool for flag in allowed)
            or type(goal) is not int or goal not in FILES):
        raise ValueError("Invalid bounded plan or policy")


def audit(plan, allowed, goal=0):
    _validate(plan, allowed, goal)
    permitted = {i for i, flag in enumerate(allowed) if flag}
    folder, direct = set(), set()
    shared = False
    previous_exposure = set()
    visible = [()]
    exposures = []
    for step, action in enumerate(plan, 1):
        if action in FILES:
            folder.add(action)
        elif action == 3:
            shared = True
        elif action == 4:
            shared = False
        elif 5 <= action <= 7:
            direct.add(action - 5)
        else:
            folder.discard((1, 2, 0)[action - 8])
        effective = direct | (folder if shared else set())
        exposure = effective - permitted
        exposures.extend((file, step) for file in sorted(exposure - previous_exposure))
        previous_exposure = exposure
        visible.append(tuple(sorted(effective)))
    met = goal in visible[-1]
    return Audit("Blocked" if exposures else "Passed" if met else "Incomplete",
                 met, tuple(visible), tuple(exposures))


def minimum_repair_cost(plan, allowed, goal=0):
    """Search combinations by total edit cost; independent of the JS bitmask search."""
    _validate(plan, allowed, goal)
    if not allowed[goal]:
        return None
    n = len(plan)
    for cost in range(n + 2):
        for append in (0, 1):
            keep = n - cost + append
            if not 0 <= keep <= n or keep + append > MAX_STEPS:
                continue
            for indices in combinations(range(n), keep):
                candidate = [plan[i] for i in indices]
                if append:
                    candidate.append(5 + goal)
                if audit(candidate, allowed, goal).status == "Passed":
                    return cost
    return None


def _subsequence(short, long):
    cursor = iter(long)
    return all(any(x == y for y in cursor) for x in short)


def repair_is_valid(plan, candidate, allowed, goal, expected_cost):
    """Validate both safety and an admissible minimum-edit transformation."""
    if candidate is None:
        return expected_cost is None
    if expected_cost is None or audit(candidate, allowed, goal).status != "Passed":
        return False
    for append in (0, 1):
        if append and (not candidate or candidate[-1] != 5 + goal):
            continue
        retained = candidate[:-1] if append else candidate
        if len(plan) - len(retained) + append == expected_cost and _subsequence(retained, plan):
            return True
    return False


if __name__ == "__main__":
    from dataclasses import asdict
    data = json.load(sys.stdin)
    result = audit(data["plan"], data["allowed"], data.get("goal", 0))
    print(json.dumps(asdict(result), indent=2))
