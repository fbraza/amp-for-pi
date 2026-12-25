// What the activity index takes of a conversation's entries (pure, tested alone): each answer of the conversation's own
// (a fork's window holds its parent's too) as one row, its time, provider, model, tokens and cost; a tool result that
// counted usage of its own (an image or classifier model's call) as one row of provider `tools`, its model the tool's
// name. Anything else, and an answer that counted nothing (failed before the provider counted any), is no row. A
// compaction's summary and a prompt cache refresh spend too, but write no entry: Durable's ledger counts them, the
// index can't.
import { AssistantEntry, epochOf, ToolResultEntry } from "@earendil-works/pi-roam/v1";
import type { ConversationId, EntryRecord } from "@earendil-works/pi-roam/v1/worker";
import type { UsageRow } from "../contract.ts";

/** The provider a tool's own usage is filed under: a tool result names no provider. */
export const TOOLS_PROVIDER = "tools";

/** pi-ai's `Usage`, as far as a row reads it. */
type Counted = {
	readonly input: number;
	readonly output: number;
	readonly cacheRead: number;
	readonly cacheWrite: number;
	readonly cost: { readonly total: number };
};

/** The rows of `entries` that are conversation `id`'s own, in their order (see the file's head). */
export function usageRows(entries: readonly EntryRecord[], id: ConversationId): UsageRow[] {
	const rows: UsageRow[] = [];
	for (const entry of entries) {
		if (entry.conversationId !== id) continue;
		const message = entry.model?.[0];
		if (AssistantEntry.is(entry) && message?.role === "assistant") {
			const row = rowOf(message.timestamp, message.provider, message.model, message.usage);
			if (row !== undefined) rows.push(row);
		} else if (ToolResultEntry.is(entry) && message?.role === "toolResult" && message.usage !== undefined) {
			const row = rowOf(message.timestamp, TOOLS_PROVIDER, message.toolName, message.usage);
			if (row !== undefined) rows.push(row);
		}
	}
	return rows;
}

/** A row of `usage`, cut to the feed's bounds; `undefined` where it counted nothing. */
function rowOf(at: number, provider: string, model: string, usage: Counted): UsageRow | undefined {
	const input = counted(usage.input);
	const output = counted(usage.output);
	const cacheRead = counted(usage.cacheRead);
	const cacheWrite = counted(usage.cacheWrite);
	const cost = counted(usage.cost.total);
	if (input + output + cacheRead + cacheWrite === 0 && cost === 0) return undefined;
	return {
		at: epochOf(Number.isFinite(at) ? at : 0),
		provider: provider.slice(0, 200),
		model: model.slice(0, 200),
		input,
		output,
		cacheRead,
		cacheWrite,
		cost,
	};
}

/** A count as the feed takes it: a finite number, never below 0 (a provider's odd answer counts as none). */
const counted = (value: number): number => (Number.isFinite(value) && value > 0 ? value : 0);
