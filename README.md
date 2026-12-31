# IntentLedger AI
A browser-based simulator for reviewing an agent’s file-sharing plan before it runs. Built for the Future of Computing track at the Future Fair.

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
This prototype uses deterministic rules and simulated plans. It does not connect to a model, inspect real documents, enforce permissions on external services or model groups and nested folders. History holds up to 40 runs in memory until reload. Export JSON to retain a trace.
