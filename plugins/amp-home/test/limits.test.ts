// Plan limits' account and windows: the nearest Anthropic account offered, its five-hour and weekly windows of the
// whole account in that order (a model family's left to the picker), none without a reading.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { ProviderId, ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import type { Usage } from "../../model-usage/contract.ts";
import { claudeAccount, limitsOf } from "../side/limits.ts";

const account = (provider: string, providerName: string): ProviderRows => ({
	provider: provider as ProviderId,
	name: provider,
	providerName,
	models: [],
});

it("reads the nearest Anthropic account, and none without one", () => {
	const rows = [
		account("a1", "Anthropic"),
		account("r", "Radius"),
		account("a2", "Anthropic"),
		account("o", "OpenAI"),
	];
	assert.equal(claudeAccount(rows)?.provider, "a2");
	assert.equal(claudeAccount([account("r", "Radius")]), undefined);
	assert.equal(claudeAccount(undefined), undefined);
});

const usage = (windows: Usage["windows"]): Usage => ({ windows, credits: null, readAt: 0 as EpochMs, error: null });

it("shows the account's five-hour then weekly windows, not a family's", () => {
	const resets = 5_000 as EpochMs;
	const limits = limitsOf(
		usage([
			{ label: "Weekly limit", period: "week", used: 0.07, resetsAt: resets },
			{ label: "Weekly limit · Opus", period: "week", used: 0.5, resetsAt: resets, model: "opus" },
			{ label: "5-hour limit", period: "five_hours", used: 0.31, resetsAt: null },
		]),
	);
	assert.deepEqual(limits, [
		{ period: "five_hours", used: 0.31, resetsAt: null },
		{ period: "week", used: 0.07, resetsAt: resets },
	]);
});

it("shows nothing without a reading or without the account's windows", () => {
	assert.deepEqual(limitsOf(undefined), []);
	assert.deepEqual(limitsOf(null), []);
	assert.deepEqual(limitsOf(usage([])), []);
});
