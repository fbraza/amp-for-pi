# The shared usage format (agreed between the picker and the usage plugins)

The picker (fbraza.amplayout) shows, for the account that bills the highlighted model, one usage line: Amp's
"Weekly limit   95% left · resets in 5d 19h" over a bar (the limit named by its period: "Monthly limit" for an account
with no weekly one), or "$12.40 credits left" without a bar; after a read that failed, the failure's words, alone or
under the last figures and their time. The data comes from
the usage plugins (`plugins/model-usage` and its siblings): a core plugin `fbraza.modelusage` and one plugin per kind of account
(`fbraza.usage-anthropic`, `fbraza.usage-radius`, later Google, OpenAI…).

## The core contract (`fbraza.modelusage`, its `contract.ts`)

- `UsageWindow = obj({ label: str(), period: oneOf("five_hours", "day", "week", "month"), used: num({ min: 0, max: 1 }),
  resetsAt: nullable(int()) /* epoch ms */, model: opt(str()) /* a model family it is for: "opus", "sonnet"…; none:
  the whole account */ })`
- `Credits = obj({ remaining: num(), currency: str() })`
- `Usage = obj({ windows: arr(UsageWindow), credits: nullable(Credits), readAt: int() /* epoch ms */, error:
  nullable(str()) })`. `readAt` is when the windows and credits were read. With an `error` (the last read failed) they
  are the last good read's and `readAt` still that read's time, not the failure's: the core keeps them so for a
  quarter of an hour at most, a window only until its `resetsAt`; with none left, `windows` is empty, `credits` `null`
  and `readAt` the failure's time. A reader shows such figures as of `readAt`, beside the error, never as current.
- `ProviderUsage`: a holdable object hosted on the server, params `{ provider: ProviderId }` (Pi's model provider thing
  id, as `ProviderRows.provider`), state `{ usage: nullable(Usage) }` (`null`: no source for that account). Read only
  while held (the picker holds it while its card is open), cached a few minutes per provider; a read under way
  survives its holder letting go, so the next hold gets it. Its server checks that
  the caller may read the provider.
- Server registry `UsageSources` (contract.server.ts): each source `{ id: string; matches(provider: { kind: KindName;
  providerType: string | undefined; method: "api_key" | "oauth" | undefined }): boolean; read(provider: ProviderId,
  ctx): Promise<{ windows; credits }> }`; the first matching source answers.

## What the picker asks

`useWeeklyUsage(provider: ProviderId, family?: string)` in amp-layout's `picker/usage.ts` (over the core contract's
`useProviderUsage` and `weeklyUsage`, imported by relative path): the most used of the weekly windows that limit the
model, its family's (`model` equal to `family`) and the account's (no `model`), since an account's week stops every
model and a family's only its own, so a family's untouched window never hides an account's spent one; without a
weekly window, the most used of their windows of another period (a Radius member's seat is monthly; of equally used
ones the longest period's), which the picker names by its `period`; else the credits; else `undefined` (no line).
amp-layout shows no line for credits of zero or less. `weeklyUsage` picks among the figures only: the picker reads
`error` and `readAt` beside it, and after a failed read shows "As of 14:32 · <the error>" under the figures, or the
error alone when there are none. A reading outlives its holder letting go (cached per provider), so a card opened
again shows the line at once.
