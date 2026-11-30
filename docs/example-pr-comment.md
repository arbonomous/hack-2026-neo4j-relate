### Reachline: Wide reach: 2 changed files reach 14 files and 38 tests through static imports. There may be more: 2 changed files not in the graph, an import cycle, 8 history-only partners. Static evidence only.

**Changed (2, plus 2 not in graph)**
- `source/core/Ky.ts`
- `source/utils/merge.ts`
- `package.json` (not in graph, effect unknown)
- `readme.md` (not in graph, effect unknown)

<details><summary>Files that import them (14)</summary>

- `source/index.ts` (direct, line 3)
- `source/utils/options.ts` (direct, line 3)
- `source/types/hooks.ts` (2 hops)
- `source/types/options.ts` (3 hops)
- `source/core/constants.ts` (4 hops)
- `source/errors/HTTPError.ts` (4 hops)
- `source/types/ky.ts` (4 hops)
- `source/types/retry.ts` (4 hops)
- `source/utils/body.ts` (4 hops)
- `source/utils/delay.ts` (4 hops)
- `source/utils/normalize.ts` (4 hops)
- `source/utils/timeout.ts` (4 hops)
- `source/errors/ForceRetryError.ts` (5 hops)
- `source/utils/type-guards.ts` (5 hops)

</details>

<details><summary>Tests that import-reach the change (38)</summary>

- `test/merge.ts`
- `test/retry.ts`
- `test/base-url.ts`
- `test/body-size.ts`
- `test/browser.ts`
- `test/bytes.ts`
- `test/context.ts`
- `test/error-data.ts`
- `test/errors.ts`
- `test/fetch.ts`
- `test/formdata-searchparams.ts`
- `test/headers.ts`
- `test/hooks.ts`
- `test/http-error.ts`
- `test/http-metadata.ts`
- `test/http-redirects.ts`
- `test/http-response-bodies.ts`
- `test/http-semantics.ts`
- `test/main.ts`
- `test/memory-leak.ts`
- `test/methods.ts`
- `test/network-error.ts`
- `test/prefix.ts`
- `test/request-body-serialization.ts`
- `test/request-construction.ts`
- `test/request-options.ts`
- `test/request-stream-support-runtimes.ts`
- `test/request-stream-support.ts`
- `test/resilience.ts`
- `test/response-consumption.ts`
- ... and 8 more

</details>

<details><summary>Changed together in history, no import path (advisory, 8)</summary>

- `test/helpers/with-page.ts` (7 commits)
- `test/helpers/create-http-test-server.ts` (4 commits)
- `test-d/hooks.ts` (3 commits)
- `test-d/normalized-options.ts` (3 commits)
- `test/helpers/index.ts` (3 commits)
- `test-d/fetch-extensions.ts` (2 commits)
- `test/helpers/parse-body.ts` (2 commits)
- `test/helpers/with-performance.ts` (2 commits)

</details>

_Static import reachability from graph ba495d049474, all static imports including type-only. No tests were run. A reachable test is not proof of coverage, and unresolved imports mean the real reach can be larger._
