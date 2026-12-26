# Radius usage

Reads your Radius organization's usage for Model usage, for the member this Pi is signed in to Radius as:

- the **budgets** that cover you, each limit by its period (five hours, a day, a week, a month), the larger of your own
  share and the shared amount;
- else your **membership seat**: how much of this month's allowance is used, until the membership's period ends;
- else the organization's **credits** available.

The Amp layout's model picker shows the weekly budget for a Radius model; without a weekly one, your most used budget
of another period or your seat's monthly allowance, named so ("Monthly limit"); else the credits left.

When Radius fails to answer for your budgets or your seat, the read fails and says so: the seat or the credits are
never shown in place of budgets that couldn't be read.

It needs the **Model usage** plugin, and this Pi signed in to Radius (the sign-in its Radius models come through).
Members who may not read billing see what Radius lets them read.

Turn this plugin off to stop asking Radius; nothing else changes.
