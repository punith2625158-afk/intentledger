# IntentLedger AI
A browser-based simulator for reviewing an agent’s file-sharing plan before it runs.

## Live demo

**[Open IntentLedger AI in your browser](https://intentledger.vercel.app/)** — no account or installation required to try the simulator.

For a quick judge walkthrough, choose **Temporary access** to see why a final-state-only check can miss a disclosure. Then open **Review multiple recipients and nested folders** and select **Check plan** to inspect the access path and replay-verified revision.

[Future Fair presentation (PowerPoint)](https://intentledger.vercel.app/IntentLedger_Future_Fair.pptx) · [View slides as PDF](https://intentledger.vercel.app/IntentLedger_Future_Fair.pdf)

## Try it
Open dist/index.html in a browser after downloading and extracting the source. No dependencies, accounts, keys or network requests are required. For static hosting, serve the dist directory.

1. In Project handoff, Alex needs Brief.pdf and may also read Notes.txt. Budget.xlsx must stay private.
2. Move the timeline from step 2 to step 4. Moving the budget and sharing the folder together expose it.
3. Select Revised plan. The alternative omits the budget move and checks every intermediate state again.
4. Try Temporary access. Revoking a folder grant cannot undo a past disclosure.
5. Change the required file to a private one. The simulator flags conflicting rules instead of silently relaxing them.

## What the model does
The structured goal is one required recipient-file pair. An allowlist defines the maximum readable set at each step. Each simulation starts from an isolated workspace with three files, one folder and one guest. Effective access is the union of direct grants and inherited folder access. Moving a file out of a folder leaves direct grants intact.

The engine records the first step of each exposure interval. A run is blocked if any interval exists, incomplete if the goal is unmet without exposure, and passed otherwise. Repair searches order-preserving subsequences and optionally appends direct delivery of the required file. It minimizes deletions plus insertions within this search space and validates the result. Ten actions bound the search to 1,024 subsets. Only the explicitly selected delivery goal is guaranteed. Review other changes before accepting a revision.

## Verification
Run `node test.js` with Node.js 20 or later. Tests include targeted policy checks and all 1,331 length-three action combinations under the default permission policy. These are synthetic consistency tests, not real-world accuracy estimates.

## Limits
The original map uses deterministic rules and simulated plans. It does not connect to a model, inspect real documents, enforce permissions on external services or model groups and nested folders. History holds up to 40 runs in memory until reload. Export JSON to retain a trace.

## V2 multi-person review

Use **Review multiple recipients and nested folders** below the heading. The original three-file map and its history remain separate. In the example, select **Check plan**. Alex sees Budget.xlsx through Atlas and Reports at step 4. Revocation at step 5 ends access but leaves the incident in the trace. Inspect the revised steps and export the JSON to see both simulations.

- Write one clause per line, such as “Alex must receive Brief.pdf”, “Mira may read Reports” or “Alex must not see Budget.xlsx”. Names are case sensitive. Use a single resource per clause. Changing instructions invalidates earlier rules and results.
- A local logistic regression classifier uses binary word and word-pair features. A closed grammar must agree with the prediction and the largest model score must reach 0.60. This heuristic threshold is uncalibrated. Unsupported language or contradictory permissions require clarification. Compatible allowed and required clauses merge into the stronger required rule. Blank lines are permitted. Names that differ only by a trailing period require disambiguation. Check both lists manually before simulating. A manual edit supersedes the draft.
- Only explicitly allowed person-resource pairs can be visible. Include folders too. Required pairs must remain visible at completion. The graph starts empty and allows multiple parents. Attach and detach change one edge. Grant and revoke change one direct grant. Access through another path survives. Cycles invalidate the plan.
- The planner first establishes an upper bound from candidate repairs, then tracks safe prefixes by edge set, keeping the fewest omissions per state and pruning prefixes that cannot improve the incumbent. It can delete original steps and append direct grants for missing required pairs, omitting redundant grants covered by a required ancestor. Each edit costs one. It replays candidates before displaying a revision. Optimality applies within these edit rules on completed searches only. It cannot guarantee preservation of other side effects.
- Limits are 16 principals, 16 resources, 32 steps, 12,000 prefix expansions and a 24,000 combined visit limit during completion. A search cutoff may return a replay-verified passing revision, explicitly marked as having unproven minimum cost. If none was found, it withholds a revision. The browser uses JavaScript. Python independently checks the implementation offline. Neither connects to real accounts. Exports include typed content and are unsigned.

## Reproduce the checks

Run these from the repository root with Node 20+ and Python 3.10+.

    node test.js
    node verification/check.js
    node verification/stress.js
    python -m unittest discover -s verification
    python verification/crosscheck.py

The graph suite compares 1,200 seeded cases with Python and exhaustively checks permitted edits for failing cases in that sample. The original cross-check covers 35,256 synthetic combinations. The 72 text smoke cases reuse phrases across names and include training phrases. They cannot estimate real-world accuracy. For the optional UI checks install Playwright, run python -m playwright install chromium and then python verification/browser.py. To rebuild dist/model.js run python verification/train.py with scikit-learn 1.8.0. The training set contains 30 hand-written phrases, ten per class. This is a small controlled-language model, with no LLM or external inference.
