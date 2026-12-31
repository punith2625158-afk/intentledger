# Independent Python policy verifier

IntentLedger's interactive simulator is browser-local JavaScript. This separate Python reference implementation checks its policy semantics and minimum-edit repair independently, without adding a backend or a runtime dependency.

## Run

Requirements: Python 3.10+ and Node.js 20+. No package installation.

```sh
python3 -m unittest discover -s verification
node test.js
python3 verification/crosscheck.py
```

Inspect an individual plan from standard input:

```sh
echo '{"plan":[1,3,4,5],"allowed":[true,false,false],"goal":0}' | python3 verification/policy_oracle.py
```

This demonstrates a transient Budget.xlsx exposure at step 2, even though the budget is private and the required Brief.pdf is delivered at the end.

## Method and measured results

The Python checker models folder membership and direct access as sets, checks effective permissions at every step, and independently searches combinations by edit cost rather than copying the JavaScript bitmask search. The comparison checks every frame's visible files, the start of each exposure interval, final goal status, and the safety and minimum admissible edit cost of the returned repair.

On the JavaScript engine from commit `89a5929751b68d50fc705b1fbca58585cc587c14`:

- 5 Python unit tests passed.
- Existing JavaScript suite: 12 targeted checks and 1,331 generated repair cases passed.
- 35,256 synthetic cross-language cases agreed (all length-zero through length-three sequences over the 11 supported actions, plus five longer sequences; eight permission policies and three goals).
- 13,320 cases contained a forbidden exposure. A final-state-only privacy check missed 168; even checking final goal delivery as well missed 8 unsafe cases.

These are exhaustive cases only within the stated short-plan domain, not an estimate of security effectiveness on real systems. The prototype models fictional files and one recipient, not arbitrary cloud permissions or live AI agents. Repair optimality applies only to the bounded deletion/optional final delivery search space.
