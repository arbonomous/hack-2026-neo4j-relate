# Stress test on six more real repos

Importer run with `--git`, then the app's Relate queries compared with an independent BFS (`node scripts/eval-relate.mjs graph.json file`). Two targets per repo: the most-imported file and a file a third of the way down the in-degree ranking.

| Repo @ commit | Files | Edges | Import time | BFS check |
|---|---|---|---|---|
| colinhacks/zod @ 9758cb6 | 523 | 1015 | 1.2 s | 2 of 2 match |
| trpc/trpc @ 08b8596 | 1364 | 3821 | 1.6 s | 2 of 2 match |
| vuejs/core @ ad81e54 | 519 | 1889 | 1.4 s | 2 of 2 match |
| vercel/swr @ 8148ef0 | 262 | 292 | 0.7 s | 2 of 2 match |
| sindresorhus/got @ c196ad0 | 181 | 566 | 1.0 s | 2 of 2 match |
| date-fns/date-fns @ a9739fb | 1778 | 5366 | 1.1 s | 2 of 2 match |

Match means: same reach set, every shortest path uses real edges with the BFS distance, and the cycle flag agrees. 12 of 12.

## What broke, and the fix

1. **Workspace imports and per-package aliases were mislabeled "external".** Only the root tsconfig/package.json was read. Now every tsconfig.json and package.json is read; the nearest tsconfig applies `baseUrl`/`paths`, and workspace package names resolve through `exports`, `source`, `module`, `main` or `types`, mapping `dist/` to `src/`. Edges found: zod 679 to 1015, trpc 3424 to 3821, swr 246 to 292, date-fns 5001 to 5366.
2. **The reach query froze on busy files.** The variable-length `DISTINCT` query enumerates paths. On got's most-imported test helper it took 17 s in Relate WASM; on zod's index it ran over 100 s. The app now uses `shortestPath` for reach, upstream and cycle detection (4 to 170 ms, same sets as BFS).
3. **Stale results after an empty or garbage diff.** Cleared now.
4. **Empty or malformed graph** gave a raw TypeError. Now a plain message.
5. **Importing an empty or non-TS folder** printed success and wrote an empty graph. Now it says nothing was found and writes nothing.

## Still limited

- `tsconfig` `extends`, project references and `exports` conditions beyond the first string are not followed. Such imports are listed as unknown.
- Imports of packages that are not in the repo stay `external-package` (most are real npm packages).
- A cycle longer than nine files may be missed by the cycle flag (eight-hop bound).
- Browser folder analysis caps at 2000 code files, so a repo like date-fns (1778) fits and larger ones need the CLI.
