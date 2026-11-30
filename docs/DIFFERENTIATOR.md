# What Reachline does that the nearest tools do not

Compared against, from their own public pages (fetched Nov 30, 2026):
- Blastline (github.com/Nxtsoft/blastline): symbol-level test impact for CI and PRs on a CGraph graph, GitHub Action, MCP server, fail-open reasons, replay benchmarks and a safety audit. Mature. Not built on Relate.
- PR Impact Map (devpost.com/software/pr-impact-map): Relate entry. Changed files, affected services, recommended tests, dependency paths. Its page says its graph is predefined and automatic discovery is future work.
- changetrail (github.com/mvirgiawancr/changetrail): existing project, not compared in depth.

Reachline does not beat Blastline on selection depth (no symbols, no CI action, no MCP). Do not claim it does.

## The differentiator: history shows where the static graph is blind

Reachline puts two graphs in one Relate store: IMPORTS (AST, with source line) and COCHANGES (from `git log`). Then it lists files that changed together with the selected file in history but have no import path to it in either direction. Neither Blastline's README nor PR Impact Map's page describes this. (Blastline uses co-change history only to score its own benchmark.)

Real example, sindresorhus/ky at pinned commit 3541888: for source/types/options.ts the static graph links 15 files and 38 tests. 21 type-test files under test-d/ import the repo's own package name (`from 'ky'`), which resolves to built output, not source. The static graph cannot link them and Reachline now reports them as `self-package` unknowns. History independently surfaces test-d/normalized-options.ts as changing together with options.ts 4 times.

## Honest measurement (docs/backtest-output.txt, scripts/backtest-cochange.mjs)

Time split on ky: train on older commits, test on the newest 60.
- 31% of co-changed file pairs in the test commits were invisible to the static graph (within 8 imports in either direction).
- Top-10 history partners recovered 17% of those, against 10% for 10 random files. Better than chance, still weak.
- Rule mode (partners seen at least 3 times, at least 20% of the file's commits, static-invisible): about 25% precision with about 1 suggestion per change. At 50% confidence, 43% precision but only 2% recall (60-commit run). The 120-commit run is worse (13 to 32% precision).
- shadcn-ui/taxonomy: the clone has only 134 commits and 2 precede the test window, so it cannot be backtested.

So this is an advisory signal, labelled advisory in the UI. It is not test selection and it is not a safety guarantee. One repo supports the numbers.
