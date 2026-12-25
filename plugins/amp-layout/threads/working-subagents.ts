// Which of a session's subagents are at work, for their rows' pulsing icon. The sessions plugin's agent thing reports
// each subagent's run (`SubagentRow.run`, `busy` while it works), as Pi's own subagent list reads it; its hold is the one
// `usePaneConversations` already keeps for the row's subagents (`useSessionAgent`: one per page, whatever each reads).
import { sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useSessionAgent } from "@earendil-works/pi-roam/v1/web/sessions";
import { useMemo } from "react";

/** What the rows read of the agent thing: its subagents not archived. */
const SUBAGENTS = ["subagents"] as const;

/**
 * The conversations of session `session`'s subagents at work: one set while the same ones work, as a report changes
 * the rows (an entry's time) at nearly every step. Empty while the agent thing isn't read.
 */
export function useWorkingSubagents(session: WorkspaceId): ReadonlySet<string> {
	const agent = useSessionAgent(sessionOf(session), SUBAGENTS);
	const rows = agent.kind === "ready" ? agent.held.data.subagents.rows : undefined;
	// A conversation's key is digits alone: joined by a space, the busy ones are one string, the same while they are.
	const busy = rows?.flatMap((row) => (row.run.kind === "busy" ? [row.conversation] : [])).join(" ") ?? "";
	return useMemo(() => new Set(busy === "" ? [] : busy.split(" ")), [busy]);
}
