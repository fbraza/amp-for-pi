# Model usage for Pi Roam

How much of your model accounts' limits you have used, for the Amp layout's model picker and any plugin that asks:
"Weekly limit 95% left · resets in 5d 19h" for the account that bills a model, or the credits left.

Three plugins, each on or off alone:

- **Model usage** (`core/`): the usage itself, read only while a page shows it, for whoever may see the account.
- **Anthropic usage** (`anthropic/`): a Claude subscription's weekly, per-model weekly and five-hour limits.
- **Radius usage** (`radius/`): your Radius organization's budgets, membership allowance or credits.

Each plugin's README says more. How it is built, and how to add a source for another kind of account: `AGENTS.md`.
