# Model usage

Shows how much of a model account's limits you have used, where another plugin asks for it: the Amp layout's model
picker shows the line "Weekly limit 95% left · resets in 5d 19h" for the account that bills the highlighted model (its
monthly, daily or five-hour limit when it has no weekly one), or the credits left when the account has no limit.

This plugin reads nothing by itself. Each kind of account has a source plugin of its own, which you turn on for the
accounts you have:

- **Anthropic usage** for a Claude subscription (an Anthropic model provider signed in with your Claude account).
- **Radius usage** for Radius, through this Pi's own sign-in to Radius.

Turn a source off and its accounts show no usage; nothing else changes. Turn this plugin off and no account shows any.

## When it reads

Only while a page shows the usage (the picker's card is open), and at most every five minutes per account however many
pages show it; a failed read is tried again after a minute, and the last good figures stay shown beside the failure,
with the time they were read. They stay for a quarter of an hour at most (a limit only until it resets): after that
only the failure shows, so an expired sign-in never leaves old figures looking current.

## Who sees it

Whoever may see the model provider in Settings sees its usage; nobody else.
