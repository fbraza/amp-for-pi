# Changelog

## [0.1.2] - 2026-12-26

- A failed read keeps the last good read's figures at that read's time, for 15 minutes at most and a window only until
  it resets, instead of telling them as the account's now; `readAt` is the figures' time.
- Without a weekly window, the line is the most used window of another period (a seat's month), then the credits.
- Readers in other repositories: name the line by its window's `period`, it may not be weekly.

## [0.1.1] - 2026-12-25

- The weekly line takes the most used of the model's family's and the account's weekly windows: an untouched
  family window no longer hides a spent account limit.
- A read runs to its end even when the card closes or the pointer moves on, and is kept for the next look.

## [0.1.0] - 2026-12-25

- First release: a model provider's usage (weekly, daily, five-hour and monthly limits, credits) for pages that ask
  for it, read only while shown and kept five minutes, for whoever may see the provider.
