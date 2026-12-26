# Amp for Pi Roam

Amp's look and layout for Pi Roam, an Amp home page, and the model usage its model picker shows. Six plugins in one
repository, each turned on or off alone in Settings → Plugins:

- **Amp look** (`plugins/amp-look`): Amp's colors, type and shapes over Pi, with its color themes, and Lucide icons in
  place of Pi's own.
- **Amp layout** (`plugins/amp-layout`): Amp's rail and threads sidebar, tabs, search palette, Files, start screen (its
  machine and folder pickers) and model picker, with no title bar.
- **Amp home** (`plugins/amp-home`): a home page in Amp's style: what needs you, what works, the latest sessions, your
  Claude plan's limits, and a switch making it what your Pi opens on.
- **Model usage** (`plugins/model-usage`): how much of your model accounts' limits you have used, read only while a
  page shows it, for whoever may see the account.
- **Anthropic usage** (`plugins/usage-anthropic`): a Claude subscription's weekly, per-model weekly and five-hour
  limits.
- **Radius usage** (`plugins/usage-radius`): your Radius organization's budgets, membership allowance or credits.

Install it from npm (`pi-roam plugin install npm:@fbraza/amp-for-pi`, or **Add plugin** on the Plugins page), or a
clone's folder (`pi-roam plugin install <folder>`): every plugin comes with it. Each plugin's
README says more. How it is built: `AGENTS.md`.
