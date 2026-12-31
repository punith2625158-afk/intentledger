"""Generalized temporal authorization verifier for simulated resources."""
from dataclasses import dataclass

@dataclass(frozen=True)
class Action:
    kind: str
    resource: str
    target: str

def audit(resources, principals, allowed, actions, required=()):
    resources, principals = set(resources), set(principals)
    allowed, required = set(allowed), set(required)
    if not required <= allowed or any(p not in principals or r not in resources for p,r in allowed):
        raise ValueError("Invalid authorization contract")
    parents = {r:set() for r in resources}
    grants = set()
    exposures = []
    previous = set()
    def ancestors(r):
        seen, todo = set(), [r]
        while todo:
            x = todo.pop()
            if x not in seen:
                seen.add(x)
                todo.extend(parents[x])
        return seen
    visible = set()
    for step, a in enumerate(actions, 1):
        if a.resource not in resources:
            raise ValueError("Unknown resource")
        if a.kind in ("attach", "detach"):
            if a.target not in resources:
                raise ValueError("Unknown parent")
            if a.kind == "attach":
                if a.resource in ancestors(a.target):
                    raise ValueError("Containment cycle")
                parents[a.resource].add(a.target)
            else:
                parents[a.resource].discard(a.target)
        elif a.kind in ("grant", "revoke"):
            if a.target not in principals:
                raise ValueError("Unknown principal")
            pair = (a.target,a.resource)
            if a.kind == "grant":
                grants.add(pair)
            else:
                grants.discard(pair)
        else:
            raise ValueError("Unknown action")
        visible = {(p,r) for r in resources for p in principals
                   if any((p,x) in grants for x in ancestors(r))}
        forbidden = visible - allowed
        exposures.extend((step,p,r) for p,r in sorted(forbidden-previous))
        previous = forbidden
    return {"status":"Blocked" if exposures else "Passed" if required <= visible else "Incomplete",
            "exposures":exposures,"visible":sorted(visible)}
