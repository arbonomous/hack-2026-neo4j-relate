# Real-repo evaluation 2: shadcn-ui/taxonomy (tsconfig aliases)

Pinned commit: 298a8857c7128a0d121e7f699dfd729f23b3966d (shallow clone, nothing executed).
tsconfig: baseUrl "." with paths "@/*" and "contentlayer/generated".
Scan: 129 files, 0 test files, 258 edges. Unresolved bookkeeping: 231 external packages, 17 imports resolving to .d.ts or .css files (not graph nodes), 7 unresolved `contentlayer/generated` imports (the target is a generated directory that is not in the repo).

Checks:
- Every local/alias specifier is accounted for: regex count 275, plus 7 bare `types` imports the regex did not cover, equals 258 edges + 24 non-external unresolved = 282.
- Direct importers of components/ui/button.tsx: grep finds 17 files, the graph has 17 edges, all through the `@/` alias or relative paths.
- Relate reach vs independent BFS on lib/utils.ts (85), components/ui/button.tsx (28), config/site.ts (21), lib/db.ts (15): identical sets, every shortest path valid, 0 bad paths.

Bug found and fixed: imports that resolve to `types/index.d.ts` and `styles/*.css` were reported as unresolved. They are now labelled non-code-target, so the unresolved count dropped from 24 to 7 and every remaining one is truly unresolvable from the repo.

Limit: the repo has no tests, so linked tests is 0 and says nothing about coverage.
