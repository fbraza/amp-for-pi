# Radius usage

Reads your Radius organization's usage for Model usage, for the member this Pi is signed in to Radius as:

- the **budgets** that cover you, each limit by its period (five hours, a day, a week, a month), the larger of your own
  share and the shared amount;
- else your **membership seat**: how much of this month's allowance is used, until the membership's period ends;
- else the organization's **credits** available.

The Amp layout's model picker shows the weekly budget for a Radius model, else the credits left.

It needs the **Model usage** plugin, and this Pi signed in to Radius (the sign-in its Radius models come through).
Members who may not read billing see what Radius lets them read.

Turn this plugin off to stop asking Radius; nothing else changes.
