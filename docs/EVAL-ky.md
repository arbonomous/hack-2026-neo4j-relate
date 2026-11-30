# Real-repo evaluation: sindresorhus/ky

Pinned commit: 3541888878c4d303a8bc2ad61815f4e048f55a5d (shallow clone, nothing executed).
Scan: 98 TS files (46 tests), 190 import edges, 121 external-package imports (not analyzed), 0 unresolved repo imports.

Checks (reproduce: `node src/importer.mjs <ky> out.json`, then `node scripts/eval-relate.mjs out.json <file>`):
- Edge count vs an independent regex: 187 vs 190. Both differences explained by hand: one commented-out export the AST correctly ignores (source/index.ts:114), and four literal dynamic imports the regex cannot see (test/retry.ts:2821, :3080, test/request-stream-support.ts:21, test/request-stream-support-runtimes.ts:30).
- Relate reach set vs independent BFS, 8 hops, four changed files: identical sets.
- Every Relate shortest path: endpoints correct, every hop an existing edge, length equals BFS distance. 0 bad paths.
- Hand-checked import cycle through source/utils/merge.ts: merge.ts:2 -> types/hooks.ts, hooks.ts:2 (type-only) -> index.ts, index.ts:13 -> merge.ts. The tool reports it as a cycle.

That cycle goes through a type-only import (hooks.ts:2), so it has no runtime effect. The UI now has a runtime-only toggle (49 of 190 ky edges are type-only).

Runtime-only check on source/utils/merge.ts: 3 downstream files (core/Ky.ts, index.ts, utils/options.ts) and 36 tests, versus 15 and 38 with all imports. An independent Python BFS over the non-type-only edges gives the same 39. Direct importers hand-checked: Ky.ts:32, index.ts:13, options.ts:3 (mixed import with a value binding, correctly kept as runtime).
