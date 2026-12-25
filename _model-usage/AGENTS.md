# Model usage: contributor guide

Each plugin's README is what people read in Settings → Plugins: keep it about using the plugin, in plain CommonMark
(no raw HTML, no relative image links). Everything about how it is built belongs here.

## How it is put together

One repository, three plugins (Pi Roam's layout C: `chord.plugins` in `package.json` lists the folders), so each can
be turned off alone. The sources import the core's contract by relative path (`../core/contract.server.ts`): each
gets its own copy, and Chord binds `UsageSources` by name.

| Where | What |
| --- | --- |
| `core/` | `fbraza.modelusage`: the usage format, `ProviderUsage`, the sources' registry, who may read, the kept readings |
| `core/contract.ts` | `UsageWindow`, `Credits`, `Usage`, `ProviderUsage` (params `{ provider }`, state `{ usage }`), `weeklyUsage` (the line a picker shows) |
| `core/contract.web.ts` | `useProviderUsage(provider)`, `useWeeklyUsage(provider, family?)` |
| `core/contract.server.ts` | `UsageSources` and what a source is (`UsageSource`, `UsageAccount`, `UsageRead`, `UsageReading`) |
| `core/server.ts` | the registry's service, `ProviderUsage`'s factory: the account, the first source that matches, the read |
| `core/reader.ts` | `ProviderUsage`'s admission: the caller's Read on the provider, at its place, live |
| `core/readings.ts` | the readings kept per provider and source: five minutes, a failure one, reads shared |
| `anthropic/` | `fbraza.usage-anthropic`: a Claude subscription's limits from Anthropic's OAuth usage endpoint |
| `radius/` | `fbraza.usage-radius`: the Radius organization's budgets, else the member's seat, else the balance |
| `test/` | the parsers on fixtures, the line's choice, the readings, the server end to end, the hooks on page stand-ins |

`ProviderUsage` is hosted on the server and reads as the server, which no tick binds: its admission (`admitReader`)
asks a local object, `UsageReader { provider, callerKey }`, which holds the provider's place (`ThingPlace`, as the
server) and follows what that place gives the caller (`Gives`): Read on the provider lets them in, a role taken away
denies the hold at once. Only the provider's own place counts (the picker names no workspace); someone who sees a
provider only through a link into another workspace is refused. The server's own code is always let in.

A read is one root as the server: the provider's kind (`Things.kindOf`), its login (`info`, held as `ModelProvider`),
the first source in `UsageSources` (by plugin name) whose `matches` says yes, then that source's `read`, handed the
provider's request auth (`authorize({})`, held as the server: refused for a provider with a configuration, which
answers only for a model's definition and revision, and that revision isn't public). `null` usage: no source knows
the account. The object follows the registry (a source turned on or off answers at once), asks every minute while
held, and the readings answer until stale, so a service is asked at most every five minutes per account (a failure,
every minute), and never while nobody holds the object. A read past 20 s fails. A failure keeps the last good
figures beside its words; one caused by its holder letting go is not kept. The readings live in the server facet's
closure, one per facet generation, never in a module.

The sources' parsers are tolerant: they take the keys they know and skip the rest, so a service changing a field
loses that field only. A source's error message is what people may see: never a token or a key in it, and a refusal
is told from its status alone (a body may echo the request).

### Anthropic

`GET https://api.anthropic.com/api/oauth/usage` with `Authorization: Bearer <OAuth access token>` and
`anthropic-beta: oauth-2025-04-20` (what Claude Code's `/usage` reads). Keys: `five_hour` (five hours, the account),
`seven_day` (week, the account), `seven_day_<family>` (week, that model family: `opus`, `sonnet`; `oauth_apps` and
anything not one lowercase word skipped), each `{ utilization, resets_at }` or `null`; `utilization` a percentage,
divided by 100 and clamped. The endpoint is undocumented and was never called from here (no Claude sign-in on the
machine that built it): the fixtures in `test/fixtures/anthropic-*.json` follow the shape Claude Code's readers
expect. An `api_key` account reads nothing. The source matches `providerType === "anthropic"`.

### Radius

`RadiusAccess` (`/v1/server/radius`): gateway, organization, principal, `token(context)`. In order, the first that
has something:

1. `GET {gateway}/v1/organizations/{org}/budgets/usage?selection=principal&principalId={principal}`: enabled budgets'
   limits per period, each the larger share of `perMember` and `shared` (`used / limit`, a limit of 0 used up by any
   spend), `resetAt` ISO. A manager gets averages without the selection.
2. `/billing/membership`: the principal's seat, `used / allowance`, monthly, resetting at the membership's
   `current_period_end`, labelled with its tier.
3. `/billing/balance`: `balance.available` in `currency`.

A 403 moves on to the next; a 401 stops (the sign-in is refused). The shapes were read on 2026-12-25 with the Radius
MCP tools that name the same routes (`budgets_usage_list`, `billing_membership_read`, `billing_balance_read`); that
account had no budgets and no seat, so `radius-budgets-member.json` and `radius-membership-seat.json` are built from
the tools' output schemas. The source matches the kind `pi.radius.models` by name (the Pi's own Radius sign-in), not
the providers plugin's `pi.providers.radius` (an API key or another login, whose account `RadiusAccess` may not be).

## Adding a source (Google, OpenAI…)

A source is a plugin of its own, so it can be turned off alone. In this repository:

1. A folder `<name>/` with `plugin.json` (`fbraza.usage-<name>`, version, title, description, an icon of Pi Roam's
   set; `requires` only what it waits on, such as a registry: contributing to `UsageSources` is no requirement),
   `plugin.ts`, `README.md`, `CHANGELOG.md`.
2. `<name>/usage.ts`: `read<Name>(read: UsageRead, fetch)` and a pure parse of the service's answer into
   `UsageWindow`s (`period` one of `five_hours`, `day`, `week`, `month`; `used` 0..1; `resetsAt` epoch ms or `null`;
   `model` a family the picker names models by: `opus`, `gemini-pro`…) and `Credits`.
3. `<name>/server.ts`: `export default defineFacet((_host, self) => self.contribute(UsageSources, [source]))`, the
   source `{ id, matches, read }`. Match on the provider's `providerType` (pi-ai's ids, `BUILT_IN_PROVIDERS` in
   `@earendil-works/pi-roam/v1/providers`: `openai-codex` for a ChatGPT sign-in, `openai` for "Sign in with ChatGPT"
   or a key, `google` for a Gemini key) and `method`, or on the kind for another plugin's provider. The request auth is
   `read.authorize()`; a credential of the plugin's own comes through a registry it waits on (in `contribute`, as
   `radius/server.ts` does).
4. Add the folder to `chord.plugins`, `files` and `tsconfig.json`'s `include`; tests in `test/<name>.test.ts` on
   fixtures with `fakeFetch` (`test/fakes.ts`), and the source in `test/sources.test.ts`'s list.

In another repository: depend on `@fbraza/model-usage` (below) and import `UsageSources` from
`@fbraza/model-usage/contract.server`.

## Using the contract from another repository (the Amp layout)

Pi Roam takes another repository's contract through a plain npm dependency pinned to a version, copied into the
importer: never a path into this folder, and never a `file:` link (a symlink is "a path out of the root"). The package
is this repository (`@fbraza/model-usage`, `exports` `./contract`, `./contract.web`, `./contract.server`), its plugins
inert in the importer's `node_modules`. Both of these install a copy:

- A tarball: `npm pack` here writes `fbraza-model-usage-<version>.tgz` (gitignored); the importer depends on
  `"@fbraza/model-usage": "file:../model-usage/fbraza-model-usage-0.1.0.tgz"`. npm extracts it, no link.
- A git tag: `"@fbraza/model-usage": "git+file:///Users/fbraza/Documents/AGENTS_STUFF/model-usage#v0.1.0"` (later
  `github:<owner>/model-usage#v0.1.0`).

Then `import { useWeeklyUsage } from "@fbraza/model-usage/contract.web"` in a page file, `import { ProviderUsage,
weeklyUsage } from "@fbraza/model-usage/contract"` anywhere. A throwaway importer outside both repositories built
this way passed `tsc`, Biome, `pi-roam plugin check`, a page stand-in test of the hook, a test server holding
`ProviderUsage` through its copy, and its page facet built and run in Chromium. An importer's tests that copy it
without `node_modules` (the Amp layout's screenshots) keep `node_modules/@fbraza/` in the copy.

## Check it

Built against Pi Roam 1.11.0 (the dev dependency); type-checked and tested against 1.10.0's runtime (Pi's own copy
under `~/Library/Application Support/Pi/runtime/`, linked as `node_modules` in a copy of the repository), so it needs
1.10.0 or a newer 1.x.

```sh
npm install --ignore-scripts
npm run check && npm test && npm run test:page
```

The end-to-end tests load a copy of the plugins (`test/repository.ts`): a test server copies Pi Roam's contracts
from the Pi Roam it runs, here this repository's `node_modules`, which a build refuses as outside the plugin's root.
`pi-roam plugin check` warns that `usage-anthropic` and `usage-radius` read with `_` in tool names: the plugins
declare no kind, so no tool carries them.

A page test (`test:page`, `pageStandIns`) runs in jsdom, where every node carries React's internals. Never compare DOM
nodes with `assert.equal`, `assert.deepEqual`, `assert.strictEqual` or their `not…` forms, inside `waitFor` too: on
failure Node inspects both values at depth 1000, the heap grows without bound, and macOS's low-swap killer kills the
test process (six `node` processes of a pi-roam page test were killed this way, looking like pi-roam using hundreds
of GB). A custom message does not stop it. Assert a string or a boolean: `assert.equal(node.getAttribute("data-x"),
"y")` or `assert.ok(document.activeElement === row, "the focus on the row")`. While debugging a page test, cap the
heap (`NODE_OPTIONS=--max-old-space-size=512 npm run test:page`) so a bad assertion fails in a second.

## Releases

Bump `version` in `package.json` and each changed plugin's `plugin.json` together, add a dated
`## [<version>] - YYYY-MM-DD` section to that plugin's `CHANGELOG.md` with what people see change, and tag
`v<version>`: the Amp layout pins the package by version.
