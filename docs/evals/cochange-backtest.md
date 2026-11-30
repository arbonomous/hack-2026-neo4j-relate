# Co-change history signal: measured value

Reachline adds a second graph to the same Relate store: `COCHANGES` edges from `git log` (no merges, commits touching 2-30 scanned files, pairs seen at least twice). The UI lists files that changed together with the selected file in history but have no import path to it in either direction. This document records what that signal is worth, measured.

## Why it exists

Real example, sindresorhus/ky at pinned commit 3541888: for `source/types/options.ts` the static graph links 15 files and 38 tests. Separately, 21 type-test files under `test-d/` import the repo's own package name (`from 'ky'`), which resolves to built output, not source, so the static graph cannot link them. Reachline reports them as `self-package` unknowns. History independently surfaces `test-d/normalized-options.ts`, which changed together with `options.ts` 4 times.

## Time-split backtest

Method: `scripts/backtest-cochange.mjs` trains on older commits and tests on the newest ones. Raw output: [cochange-backtest.txt](cochange-backtest.txt).

- 31% of co-changed file pairs in the 60 test commits were invisible to the static graph (within 8 hops in either direction).
- Top-10 history partners recovered 17% of those, against 10% for 10 random files. Better than chance, still weak.
- Rule mode (partners seen at least 3 times, at least 20% of the file's commits, static-invisible): about 25% precision with about 1 suggestion per change. At 50% confidence, 43% precision but 2% recall (60-commit run). The 120-commit run is worse (13 to 32% precision).
- shadcn-ui/taxonomy: the clone has only 134 commits and 2 precede the test window, so it cannot be backtested.

## What is claimed

The signal is advisory and is labelled advisory in the UI. It is not test selection and not a safety guarantee. One repo supports these numbers.
