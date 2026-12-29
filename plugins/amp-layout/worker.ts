// The worker's part: it tells the server which pull requests the session is about, from the shell commands its agents
// ran (a script's nested ones too) and the links its people sent, when a wait of its agent is over, and what its
// conversations spent (`activity/indexer.ts`). It changes nothing the agents see.
import { type Context, contribute, defineFacet } from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import {
	type ConversationId,
	chord,
	defineExtension,
	GenerationTask,
	hook,
	ToolTask,
	WorkerRuntime,
} from "@earendil-works/pi-roam/v1/worker";
import { HarnessPlugins, SessionHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { feedActivity } from "./activity/indexer.ts";
import { SessionPulls, SessionWaits } from "./contract.ts";
import { ampLayoutPlugin } from "./plugin.ts";
import { pullsNamed, pullsRun } from "./sessions/pulls.ts";
import { waitIsOver } from "./sessions/waits.ts";

const SHELLS: ReadonlySet<string> = new Set(["bash", "powershell"]);

export default defineFacet((host) => {
	feedActivity(host);
	contribute(host, ampLayoutPlugin.id("agent"), (part) => {
		const { session } = part.registry(WorkerRuntime).value;
		const harness = part.registry(SessionHarness);
		const tell = async (
			conversation: ConversationId,
			{ urls, changed }: { readonly urls: readonly string[]; readonly changed: boolean },
			context: Context,
		) => {
			if (urls.length === 0 && !changed) return;
			// A side note of the agent's work: a refusal (a machine the session no longer works on), a lost link or a
			// location not known never fails its tool or its request.
			await aside(async () => {
				const location = await harness.value?.location(conversationKey(conversation), context);
				if (location === undefined) return;
				const args = { urls: urls.slice(0, 50), machine: location.machine, changed };
				await chord(async (ctx) => (await ctx.get(SessionPulls, { session })).found(args, ctx), context);
			});
		};
		part.contribute(HarnessPlugins, [
			defineExtension({
				name: ampLayoutPlugin.id("session"),
				hooks: [
					hook(ToolTask, {
						afterTool: async (call, result, api, context) => {
							const script = call.arguments.command;
							if (SHELLS.has(call.name) && typeof script === "string")
								await tell(api.conversationId, pullsRun(script, outputOf(result)), context);
							return undefined;
						},
					}),
					hook(GenerationTask, {
						beforeRequest: async ({ messages }, api, context) => {
							if (waitIsOver(messages))
								await aside(() =>
									chord(async (ctx) => (await ctx.get(SessionWaits, { session })).over({}, ctx), context),
								);
							const last = messages.at(-1);
							if (last?.role === "user")
								await tell(
									api.conversationId,
									{ urls: pullsNamed(personsWords(last.content)), changed: false },
									context,
								);
							return undefined;
						},
					}),
				],
			}),
		]);
	});
});

/** Runs `note`, a side note of the agent's work: whatever it throws stays here, never reaching the agent. */
async function aside(note: () => Promise<unknown>): Promise<void> {
	try {
		await note();
	} catch {
		// Nothing the agent should see: the sidebar only misses this note.
	}
}

type Texts = string | readonly { readonly type: string; readonly text?: string }[];

const textOf = (content: Texts): string =>
	typeof content === "string" ? content : content.map(({ text }) => text ?? "").join("\n");

/** A shell call's output: a failed one may have only what the model reads. */
function outputOf({ structuredOutput, output }: { structuredOutput?: unknown; output?: Texts }): string {
	const { output: whole } = (structuredOutput ?? {}) as { readonly output?: unknown };
	return typeof whole === "string" ? whole : textOf(output ?? "");
}

/** An input's text if a person sent it (its sender block comes first), not another agent or a plugin. */
function personsWords(content: Texts): string {
	const text = textOf(content);
	return text.startsWith('<sender kind="person"') ? text : "";
}
