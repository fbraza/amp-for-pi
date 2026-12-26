# Model usage: contributor guide

How the three usage plugins are built: this one (`fbraza.modelusage`, the core), `usage-anthropic` and `usage-radius`
beside it. The repository's `AGENTS.md` holds what is common to all its plugins.

## How it is put together

Three plugins, so each can be turned off alone. The sources import the core's contract by relative path
(`../model-usage/contract.server.ts`): each gets its own copy, and Chord binds `UsageSources` by name. The Amp
layout's picker imports `contract.web.ts` and `contract.ts` the same way.

| Where | What |
| --- | --- |
| `plugins/model-usage/` | `fbraza.modelusage`: the usage format, `ProviderUsage`, the sources' registry, who may read, the kept readings |
| `contract.ts` | `UsageWindow`, `Credits`, `Usage`, `ProviderUsage` (params `{ provider }`, state `{ usage }`), `weeklyUsage` (the line a picker shows: the week's window, else another period's, else the credits) |
| `contract.web.ts` | `useProviderUsage(provider)`, `useWeeklyUsage(provider, family?)` |
| `contract.server.ts` | `UsageSources` and what a source is (`UsageSource`, `UsageAccount`, `UsageRead`, `UsageReading`) |
| `server.ts` | the registry's service, `ProviderUsage`'s factory: the account, the first source that matches, the read |
| `reader.ts` | `ProviderUsage`'s admission: the caller's Read on the provider, at its place, live |
| `readings.ts` | the readings kept per provider and source: five minutes, a failure one, reads shared; a failure's figures, the last good read's at its time, a quarter of an hour at most |
| `plugins/usage-anthropic/` | `fbraza.usage-anthropic`: a Claude subscription's limits from Anthropic's OAuth usage endpoint |
| `plugins/usage-radius/` | `fbraza.usage-radius`: the Radius organization's budgets, else the member's seat, else the balance |
| each plugin's `test/`, `test-kit/fakes.ts`, `test-kit/fixtures/` | the parsers on fixtures, the line's choice, the readings, the server end to end, the hooks on page stand-ins |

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

A failed reading's `readAt` is its figures' time (the last good read's), never the failure's, however many failures
follow: the kept reading holds when its service was last asked apart (`askedAt`), which is what the minute counts
from. The figures go once they are older than `KEPT_MS` (a quarter of an hour), and a window alone once its
`resetsAt` is past; with none left `readAt` is the failure's time. So an expired sign-in shows the last figures as of
their time for a quarter of an hour, then its words alone. `weeklyUsage` picks among the figures and says nothing of
`error` or `readAt`: a reader that shows a line must look at both (the Amp layout's `picker/usage.ts`, `shownUsage`:
"As of 14:32 · <the error>" under the figures, the bar dimmed, or "Usage not read: <the error>" alone).

`weeklyUsage` takes, of the windows that limit the model (its family's and the account's), the most used weekly one;
without a weekly one, the most used of the other periods (the month's first among equals, then the day's, then the
five hours'); else the credits. A reader names the line by the window's `period` (the picker: "Monthly limit",
"Daily limit", "5-hour limit"), never "Weekly limit" unseen.

The sources' parsers are tolerant: they take the keys they know and skip the rest, so a service changing a field
loses that field only. A source's error message is what people may see: never a token or a key in it, and a refusal
is told from its status alone (a body may echo the request).

### Anthropic

`GET https://api.anthropic.com/api/oauth/usage` with `Authorization: Bearer <OAuth access token>` and
`anthropic-beta: oauth-2025-04-20` (what Claude Code's `/usage` reads). Keys: `five_hour` (five hours, the account),
`seven_day` (week, the account), `seven_day_<family>` (week, that model family: `opus`, `sonnet`; `oauth_apps` and
anything not one lowercase word skipped), each `{ utilization, resets_at }` or `null`; `utilization` a percentage,
divided by 100 and clamped. The endpoint is undocumented and was never called from here (no Claude sign-in on the
machine that built it): the fixtures in `test-kit/fixtures/anthropic-*.json` follow the shape Claude Code's readers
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

A 403 or a 404 moves on to the next (not the member's to read, or not there; all three so refused, the read fails
with the last refusal). Anything else fails the whole read at once: a 401 (the sign-in is refused), a 429, a 5xx, a
request that got no answer, an answer that is no JSON. Going on would keep a seat or a balance as a good reading of
an account whose budgets just couldn't be read. An account with no budget for the week still shows a line: its most
used budget of another period, or its seat's month (`weeklyUsage`). The shapes were read on 2026-12-25 with the Radius
MCP tools that name the same routes (`budgets_usage_list`, `billing_membership_read`, `billing_balance_read`); that
account had no budgets and no seat, so `radius-budgets-member.json` and `radius-membership-seat.json` are built from
the tools' output schemas. The source matches the kind `pi.radius.models` by name (the Pi's own Radius sign-in), not
the providers plugin's `pi.providers.radius` (an API key or another login, whose account `RadiusAccess` may not be).

## Adding a source (Google, OpenAI…)

A source is a plugin of its own, so it can be turned off alone. In this repository:

1. A folder `plugins/usage-<name>/` with `plugin.json` (`fbraza.usage-<name>`, version, title, description, an icon
   of Pi Roam's set; `requires` only what it waits on, such as a registry: contributing to `UsageSources` is no
   requirement), `plugin.ts`, `README.md`, `CHANGELOG.md`. `chord.plugins` (`plugins/*`) takes it in.
2. `usage.ts`: `read<Name>(read: UsageRead, fetch)` and a pure parse of the service's answer into
   `UsageWindow`s (`period` one of `five_hours`, `day`, `week`, `month`; `used` 0..1; `resetsAt` epoch ms or `null`;
   `model` a family the picker names models by: `opus`, `gemini-pro`…) and `Credits`.
3. `server.ts`: `export default defineFacet((_host, self) => self.contribute(UsageSources, [source]))`, the
   source `{ id, matches, read }`. Match on the provider's `providerType` (pi-ai's ids, `BUILT_IN_PROVIDERS` in
   `@earendil-works/pi-roam/v1/providers`: `openai-codex` for a ChatGPT sign-in, `openai` for "Sign in with ChatGPT"
   or a key, `google` for a Gemini key) and `method`, or on the kind for another plugin's provider. The request auth is
   `read.authorize()`; a credential of the plugin's own comes through a registry it waits on (in `contribute`, as
   `usage-radius/server.ts` does).
4. Tests in its `test/<name>.test.ts` on fixtures (`test-kit/fixtures/`) with `fakeFetch` (`test-kit/fakes.ts`), and
   the source in `plugins/model-usage/test/sources.test.ts`'s copy and list.

In another repository: depend on this repository through git, pinned to a release tag (`model-usage-v<version>`, the repository's `AGENTS.md`) (a plain npm
dependency, copied into the importer: never a path into this folder, never a `file:` link, which is "a path out of the
root"), and import `UsageSources` from
`amp-for-pi/model-usage/contract.server` (`package.json`'s `exports`).
