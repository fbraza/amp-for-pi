# Anthropic usage

Reads a Claude subscription's limits for Model usage: the weekly limit, the weekly limit of each model family Anthropic
counts apart (Opus, Sonnet), and the five-hour limit. The Amp layout's model picker shows the weekly one for the
highlighted Claude model (the five-hour one for an account with no weekly limit).

It needs the **Model usage** plugin, and an Anthropic model provider signed in with your Claude account (Settings, Model
providers, Anthropic, Sign in). A provider set up with an API key has no such limits: it shows no usage.

## What it asks Anthropic

The same figures Claude Code's `/usage` shows, from Anthropic's usage endpoint, with the provider's own sign-in. It is
not a documented API: if Anthropic changes it, the usage line goes away or shows the error until this plugin is
updated. A provider with settings of its own (headers, model overrides) can't be read this way and shows that it
can't.

Turn this plugin off to stop asking Anthropic; nothing else changes.
