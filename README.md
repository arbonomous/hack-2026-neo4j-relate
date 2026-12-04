# Reachline

**Before you change a file, see what follows.** Reachline parses a TypeScript repo locally, builds the import graph in Relate, and shows every file and test your change can reach, with the source line behind every hop, plus an honest list of what the graph cannot know. Nothing is uploaded. No account, no API key, no paid service.

![Reachline reviewing a change in the ky repository](docs/screenshots/polish-desktop.png)

## Use case

Reviewers and coding agents change files blind: the blast radius of an edit usually shows up as the next failing build. Reachline makes the blast radius visible before the change, and says plainly when it does not know.

## Quick start (two minutes)

```bash
npm ci
npm run dev
```

Open the printed local URL. Pick a sample graph from the dropdown (sindresorhus/ky and shadcn-ui/taxonomy, real MIT-licensed repos at pinned commits; samples contain paths, line numbers, hashes and commit ids, no source and no author names), choose a changed file, and read the paths, unknowns and history panel. Tick "Runtime imports only" to drop type-only edges.

Or point it at your own work: paste a `git diff` and the changed files are detected automatically, or choose a local project folder and it is analyzed in your browser, byte-identical to the CLI result on the repos checked.

## How Relate is used

- **Mode:** in memory in the browser (`@relate/relate-wasm`), and single file on disk (`.rl`, via `relate-db`).
- **Why this mode:** the browser app has to run with no server and no upload, so the graph lives in memory and is rebuilt per repo in seconds. The single-file store exists so a judge can open the same graph with the Python or CLI tools and inspect it without running the app.
- **What the graph models:** `File` nodes (path, hash, test flag), `IMPORTS` edges (source line, kind, type-only flag, source hash), `COCHANGES` edges from `git log`, and one `Snapshot` node.

- **`@relate/relate-wasm` 1.4.0 in the browser.** The import graph is loaded with `CREATE` statements, then queried with real Cypher: one variable-length reach query and one `shortestPath` per affected file (up to eight hops), using `nodes(p)`, `relationships(p)`, `DISTINCT`, `ORDER BY` and undirected relationship matching. The page shows the actual Cypher it ran.
- **Two graphs in one store.** `IMPORTS` edges from the TypeScript AST, each with its source line and file hash, plus `COCHANGES` edges from `git log`. That combination answers a question neither graph answers alone: which files changed together in history but have no import path?
- **`relate-db` 1.4.0 (Python).** `scripts/persist.py` builds a native persistent `.rl` store from a snapshot; a prebuilt store for the synthetic fixture ships in `fixtures/checkout/fixture.rl`.

## Where the data lives

`fixtures/checkout/fixture.rl` is a persistent Relate store (8 files, 7 import edges, 1 snapshot). Open it with:

```python
import relate
with relate.connect('fixtures/checkout/fixture.rl') as c:
    print(c.execute('MATCH (f:File)-[e:IMPORTS]->(g:File) RETURN f.path, e.line, g.path').fetchall())
```

Copy it first if you do not want to modify the file. Real-repo graphs ship as JSON snapshots in `public/samples/`; `scripts/persist.py` turns any snapshot into a `.rl` store.

## What you get

- A blast-radius map: the changed file at the centre, one ring per import hop, tests as squares, hover any node for the exact import line behind each hop.
- Change impact: downstream files and reachable tests, each with its shortest import path and the source line behind every hop.
- A one-line risk reading (narrow, moderate or wide) computed from counts, with every blind spot listed. A reading aid, not a score.
- Unknowns reported as results, never passed over: external packages, unresolved aliases, non-literal dynamic imports, parse errors, skipped files.
- History-only partners: files that changed together but share no import path. Advisory, measured in [docs/evals/cochange-backtest.md](docs/evals/cochange-backtest.md).
- A runtime-only toggle that drops type-only edges (49 of 190 edges on ky), and import-cycle flagging.
- One-tap exports: copy as a PR comment, copy as a coding-agent prompt, or download the full Markdown brief.

<p>
  <img src="docs/screenshots/m1-top.png" width="280" alt="Reachline on a phone: diff input and changed files">
  <img src="docs/screenshots/m2-bottom.png" width="280" alt="Reachline on a phone: risk summary and results">
</p>

## Checked on real repos

| Repo (pinned commit) | Files | Edges | Result |
|---|---|---|---|
| [sindresorhus/ky](docs/evals/ky.md) @ 3541888 | 98 TS | 190 | Reach sets and every shortest path matched an independent BFS; a real import cycle found and hand-checked |
| [shadcn-ui/taxonomy](docs/evals/taxonomy.md) @ 298a885 | 129 | 258 | tsconfig `@/*` aliases resolved; every importer of a sample component accounted for |

Six more repos (zod, tRPC, Vue core, SWR, got, date-fns), including monorepos, are in [docs/evals/stress.md](docs/evals/stress.md): 12 of 12 reach sets matched an independent BFS, and the stress run found and fixed five bugs.

## Honest limits

- File-level reachability, not symbol-level. A reachable test is not proof of coverage. No tests are executed.
- Static imports, re-exports, type-only imports, `require` and literal dynamic `import()`. Aliases: nearest-tsconfig `baseUrl` / `paths`, and workspace package names via package.json `exports`/`main`. No tsconfig `extends` or project references.
- Eight-hop reach bound. Browser folder analysis caps at 2000 code files / 20 MB and carries no git history; use the CLI with `--git` for history.
- The history signal is weak and advisory: about 25% precision at about one suggestion per change on ky.
- Verified in Brave and headless Firefox 157; not tested in Safari.

## Related tools

- [Blastline](https://github.com/Nxtsoft/blastline): symbol-level test selection for CI, with a GitHub Action and MCP server. Deeper on selection, not built on Relate. Reachline is file-level and does not claim otherwise.
- [PR Impact Map](https://devpost.com/software/pr-impact-map): Relate hackathon entry whose page describes a predefined graph, with automatic discovery as future work. Reachline builds the graph from your code, locally, and shows the evidence behind every answer.

## Develop

Node 22+.

```bash
npm test                                              # 13 tests
npm run build                                         # production build
node src/importer.mjs path/to/repo graph.json [--git] # snapshot a repo (refuses to overwrite)
node scripts/eval-relate.mjs graph.json src/file.ts   # cross-check Relate against an independent BFS
node scripts/backtest-cochange.mjs path/to/repo 60 10 # time-split test of the history signal
python3 scripts/persist.py graph.json store.rl        # native Relate store (needs relate-db)
```

Layout: `web/` is the browser app (vite entry), `src/` the analyzer and CLI, `scripts/` evaluation and persistence, `test/` the node tests, `fixtures/` synthetic test repos, `public/samples/` pinned real-repo snapshots, `docs/` evals, example exports and screenshots.

A graph snapshot contains file paths, import specifiers, line numbers and hashes, never file bodies. Review it before sharing.

Licence: MIT. Uses `@relate/relate-wasm` (Apache-2.0).
