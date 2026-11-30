You are changing: source/core/Ky.ts, source/utils/merge.ts.
These changed files are not in the dependency graph, so their effects are unknown: package.json, readme.md.

Reachline summary: Wide reach: 2 changed files reach 14 files and 38 tests through static imports. There may be more: 2 changed files not in the graph, an import cycle, 8 history-only partners. Static evidence only.

Before you finish:
1. Check the direct importers and make sure each still compiles and behaves the same:
- source/index.ts:3
- source/utils/options.ts:3
2. Run or inspect these tests, which import-reach the change:
- test/merge.ts
- test/retry.ts
- test/base-url.ts
- test/body-size.ts
- test/browser.ts
- test/bytes.ts
- test/context.ts
- test/error-data.ts
- test/errors.ts
- test/fetch.ts
- test/formdata-searchparams.ts
- test/headers.ts
- test/hooks.ts
- test/http-error.ts
- test/http-metadata.ts
- test/http-redirects.ts
- test/http-response-bodies.ts
- test/http-semantics.ts
- test/main.ts
- test/memory-leak.ts
- test/methods.ts
- test/network-error.ts
- test/prefix.ts
- test/request-body-serialization.ts
- test/request-construction.ts
- test/request-options.ts
- test/request-stream-support-runtimes.ts
- test/request-stream-support.ts
- test/resilience.ts
- test/response-consumption.ts
- ... and 8 more
3. Treat these as unknown, not safe:
- none
4. These files changed together with yours in git history but have no import path. Check them if the change touches shared behavior:
- test/helpers/with-page.ts (7 commits)
- test/helpers/create-http-test-server.ts (4 commits)
- test-d/hooks.ts (3 commits)
- test-d/normalized-options.ts (3 commits)
- test/helpers/index.ts (3 commits)
- test-d/fetch-extensions.ts (2 commits)
- test/helpers/parse-body.ts (2 commits)
- test/helpers/with-performance.ts (2 commits)

Limits: static imports only (all static imports including type-only). Passing tests do not prove the change is safe, and a missing path does not prove independence. Graph ba495d049474.
