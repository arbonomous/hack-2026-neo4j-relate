# Reachline

Evidence-first change review for TypeScript repos, built on Relate. Name chosen by the author; not a trademark search.

Before you change a file, see which files and tests can reach it through imports, with the source line behind every hop, and see what the analysis could not resolve. Unknown is reported as a result, never as a pass.

## What it does

- Parses a TS/JS project locally with the TypeScript compiler AST. Static imports, re-exports, type-only imports, `require`, and literal dynamic `import()`. Resolves relative paths and tsconfig `baseUrl` / `paths` aliases.
- Every edge keeps its line number and a hash of the source file. File bodies are never stored.
- Loads the graph into Relate (WASM 1.4.0, in the browser) and runs the real Cypher: a reach query and one `shortestPath` per affected file, up to eight hops.
- Separates what it knows from what it does not: external packages, unresolved local or alias imports, non-literal dynamic imports, parse errors, skipped symlinks and oversize files.
- With `--git`, adds a COCHANGES graph from `git log` and lists files that changed together in history but have no import path. Advisory, with measured limits in `docs/DIFFERENTIATOR.md`.
- Paste a `git diff` and the changed files are detected (modified, added, deleted, renamed). Several files at once are analyzed together. Files not in the graph, such as configs, docs and new files, are listed as unknown effects.
- Choose a project folder in the page and it is analyzed in the browser with the TypeScript compiler, no CLI and no upload. The result is identical to the command-line importer (same snapshot id on two real repos). No git history this way; use `--git` for that.
- One-line risk summary at the top. It is rule-based from facts, not a score: narrow, moderate or wide by files reached (5 or more or 8% of non-test files is moderate, 25 or more or 25% is wide), plus every blind spot found (unresolved imports in the affected files, changed files not in the graph, cycles, history-only partners).
- Copy the result as a PR comment or as an agent prompt, or download the full brief.
- Flags import cycles, and offers a "runtime imports only" toggle that drops type-only edges.
- Exports a Markdown review brief. Builds a native persistent Relate store (`scripts/persist.py`).

## Evidence

Two pinned real-repo checks: sindresorhus/ky (98 TS files, 190 edges, `docs/EVAL-ky.md`) and shadcn-ui/taxonomy (129 files, tsconfig `@/*` aliases, `docs/EVAL-taxonomy.md`). Reach sets matched an independent BFS, all shortest paths verified, a real cycle hand-checked. Runtime-only mode on `source/utils/merge.ts` drops 15 downstream files and 38 tests to 3 and 36, hand-verified. Related tools and honest limits: `docs/DIFFERENTIATOR.md`.

## Try it in two minutes

```
npm ci
npm run dev
```

Open the printed local URL. Pick a sample graph from the dropdown (the ky and taxonomy samples are real MIT-licensed repos at pinned commits; they contain paths, line numbers, hashes and commit ids, no source and no author names), choose a changed file, and read the paths, unknowns and history panel. Tick "Runtime imports only" to drop type-only edges.

## Relate capabilities used

- `@relate/relate-wasm` 1.4.0 in the browser: `CREATE` nodes and relationships with properties, variable-length paths, `shortestPath`, `nodes(p)`, `relationships(p)`, `DISTINCT`, `ORDER BY`, undirected relationship match.
- `relate-db` 1.4.0 (Python) for a native persistent `.rl` store (`scripts/persist.py`). A prebuilt `fixture.rl` of the synthetic fixture is included.
- No LLM, no paid service, no API key.

## Run it

Node 22+. No API key, account or paid service.

```
npm ci
npm test
node src/importer.mjs path/to/repo graph.json [--git]   # refuses to overwrite; --git reads git log only
npm run dev                                     # then load graph.json in the page
node scripts/eval-relate.mjs graph.json src/some/file.ts   # check Relate against an independent BFS
node scripts/backtest-cochange.mjs path/to/repo 60 10   # time-split check of the history signal
python3 scripts/persist.py graph.json repo.rl   # optional, needs relate-db
```

`graph.json` contains file paths, import specifiers, line numbers and hashes. Review it before sharing.

## Limits

- Folder picking uses the standard directory input. The browser lists every file in the folder, including node_modules, but only reads the code files that are not in excluded folders. Hidden folders, symlinks and files over 1 MB or beyond 2000 code files are skipped or refused. Folder picking verified in Brave and headless Firefox 157: same 98-file snapshot id as the CLI on the ky sample. Not tested in Safari.
- The risk level is a reading aid. It does not predict breakage.

- File-level reachability, not symbols. A reachable test is not proof of coverage. No tests are executed.
- Alias support is tsconfig `baseUrl` / `paths` at the repo root only. No `extends`, project references or package exports maps.
- Eight-hop bound. 2000-file cap in the browser.
- Evaluated on two real repos so far.

Related tools and what is and is not claimed: `docs/DIFFERENTIATOR.md`.

Licence: MIT. Uses `@relate/relate-wasm` (Apache-2.0). Not yet published or submitted.
