// What the palette lists for a filter and a query, in Amp's order (its command palette's root layer), over what the
// page offers: the commands handled where the focus was, the sessions (Amp's threads) and the workspaces (its
// spaces). Matching is Pi's own scale (`rankLabel`, the command menu's and the mentions'): exact 100, a prefix 80,
// the query's words starting the label's 60, a substring 50, the characters in order 1 to 20. A command matches by
// its title or a search term, ties going to the title, then to the higher priority, then by title, as Pi's menu
// ranks them.
//
// - All, no query: Recent (the six sessions touched last, the one in view left out), then the commands by group
//   (`sections.ts`), each group in the walk's order (the nearest scope's first).
// - All, a query: the commands matching strongly (a substring or better: Views keep their group, the rest are
//   Commands), the sessions and spaces whose title holds the query (Sessions), "Search messages… <query>", the
//   commands matching weakly, then the other sessions and spaces matching. With no title holding the query and no
//   weak command, the matching sessions follow the commands and "Search messages…" stands alone in Prompt. At most
//   20 sessions and spaces. Amp's Prompt also offers commands taking the query ("New session… rem"); a plugin's
//   command taking a query (`forQuery`) is offered by its title alone (`commands.ts` says why), so Prompt holds
//   Search messages….
// - Commands: their groups, a query ranking them (each keeps its group). A query starting with ">" is a Commands query.
// - Sessions: the sessions by recency then the spaces, a query ranking them, at most 50, no headings; no match
//   offers "Search messages… <query>".
//
// Pure: the palette (`palette.tsx`) draws what this answers.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import { SECTIONS, type Section } from "./sections.ts";

/** The palette's filters, its chips. */
export const FILTERS = ["all", "commands", "sessions"] as const;

export type Filter = (typeof FILTERS)[number];

/** A command the palette offers: its id, its words, its group. */
export type CommandItem = {
	readonly kind: "command";
	readonly key: string;
	readonly title: string;
	readonly terms: readonly string[];
	readonly section: Section;
	readonly priority: number;
};

/** A session or a workspace (a space) the palette offers, by its title; a session by when it was touched. */
export type WorkspaceItem = {
	readonly kind: "session" | "space";
	readonly key: WorkspaceId;
	readonly title: string;
	readonly touchedAt?: number;
};

export type Item = CommandItem | WorkspaceItem;

/** "Search messages… <query>": the palette's message search, which lists the hits in its place. */
export type SearchItem = { readonly kind: "search"; readonly key: "search-messages" };

/** A group's heading: a command group, or one of the palette's own. */
export type Heading = Section | "recent" | "commands" | "sessions" | "prompt";

/** A row: what it shows, and the group it opens (`undefined`: it stays in the group above, no heading of its own). */
export type Row = { readonly item: Item | SearchItem; readonly heading: Heading | undefined };

/** What the palette offers now. `current`: the session in view, which Recent leaves out. */
export type Offered = {
	readonly commands: readonly CommandItem[];
	readonly sessions: readonly WorkspaceItem[];
	readonly spaces: readonly WorkspaceItem[];
	readonly current?: WorkspaceId | undefined;
};

/** How many sessions Recent shows, Amp's. */
const RECENT = 6;

const SEARCH: SearchItem = { kind: "search", key: "search-messages" };

/** The filter and query the field's text means: a leading ">" asks for the commands. */
export function readQuery(text: string, filter: Filter): { readonly filter: Filter; readonly query: string } {
	const trimmed = text.trim();
	return trimmed.startsWith(">") ? { filter: "commands", query: trimmed.slice(1).trim() } : { filter, query: trimmed };
}

/** The rows for `filter` and `query` (already read by `readQuery`) over `offered`. */
export function resultsOf(filter: Filter, query: string, offered: Offered): readonly Row[] {
	const listed = offered.commands;
	switch (filter) {
		case "commands":
			return query === "" ? grouped(listed) : ranked(listed, query).map(({ item }) => row(item, item.section));
		case "sessions": {
			const workspaces = workspacesFor([...byRecency(offered.sessions), ...offered.spaces], query).slice(0, 50);
			if (workspaces.length === 0 && query !== "") return [row(SEARCH, undefined)];
			return workspaces.map((item) => row(item, undefined));
		}
		case "all":
			return query === "" ? [...recent(offered), ...grouped(listed)] : everything(query, listed, offered);
	}
}

/** All with a query (see the file's head). */
function everything(query: string, listed: readonly CommandItem[], offered: Offered): readonly Row[] {
	const workspaces = ranked([...byRecency(offered.sessions), ...offered.spaces], query).slice(0, 20);
	const commands = ranked(listed, query);
	const strong = commands.filter(({ score }) => score >= SUBSTRING);
	const weak = commands.filter(({ score }) => score < SUBSTRING);
	const titled = workspaces.filter(({ score }) => score >= SUBSTRING);
	const others = workspaces.filter(({ score }) => score < SUBSTRING);
	const commandRow = ({ item }: Ranked<CommandItem>) => row(item, item.section === "views" ? "views" : "commands");
	if (titled.length === 0 && weak.length === 0)
		return [
			...strong.map(commandRow),
			...workspaces.map(({ item }, at) => row(item, at === 0 ? "sessions" : undefined)),
			row(SEARCH, "prompt"),
		];
	return [
		...strong.map(commandRow),
		...titled.map(({ item }, at) => row(item, at === 0 ? "sessions" : undefined)),
		// In the titles' group, else in the strong commands' (Amp's empty section): no heading of its own.
		row(SEARCH, undefined),
		...weak.map(commandRow),
		...others.map(({ item }, at) => row(item, at === 0 ? "sessions" : undefined)),
	];
}

/** Recent: the sessions touched last, the one in view left out. */
function recent(offered: Offered): readonly Row[] {
	return byRecency(offered.sessions)
		.filter((session) => session.key !== offered.current)
		.slice(0, RECENT)
		.map((item) => row(item, "recent"));
}

/** The commands by group in the palette's order, each group in the order given. */
function grouped(commands: readonly CommandItem[]): readonly Row[] {
	return SECTIONS.flatMap((section) => commands.filter((command) => command.section === section)).map((item) =>
		row(item, item.section),
	);
}

/** `workspaces` for a query: as given without one, else those matching, the best first (ties keep their order). */
function workspacesFor(workspaces: readonly WorkspaceItem[], query: string): readonly WorkspaceItem[] {
	return query === "" ? workspaces : ranked(workspaces, query).map(({ item }) => item);
}

/** A row opening `heading`'s group; the group of the row above it when that is the same (the palette draws one). */
function row(item: Item | SearchItem, heading: Heading | undefined): Row {
	return { item, heading };
}

/** Newest touched first. */
function byRecency(sessions: readonly WorkspaceItem[]): readonly WorkspaceItem[] {
	return sessions.toSorted((a, b) => (b.touchedAt ?? 0) - (a.touchedAt ?? 0));
}

/** `rankLabel`'s score of a substring: at or above it a match is strong (Amp's `strong`), below it weak. */
const SUBSTRING = 50;

type Ranked<I extends Item> = { readonly item: I; readonly score: number; readonly byTerm: boolean };

/** The items matching `query`, the best first: a title's match before a term's on a tie, then priority, then title. */
export function ranked<I extends Item>(items: readonly I[], query: string): readonly Ranked<I>[] {
	const found: (Ranked<I> & { readonly at: number })[] = [];
	for (const [at, item] of items.entries()) {
		let score = rankLabel(query, item.title);
		let byTerm = false;
		if (item.kind === "command")
			for (const term of item.terms) {
				const termScore = rankLabel(query, term);
				// Strictly better only: on a tie the title's match counts.
				if (termScore > score) {
					score = termScore;
					byTerm = true;
				}
			}
		if (score > 0) found.push({ item, score, byTerm, at });
	}
	return found.sort(
		(a, b) =>
			b.score - a.score ||
			Number(a.byTerm) - Number(b.byTerm) ||
			priorityOf(b.item) - priorityOf(a.item) ||
			(a.item.kind === "command" && b.item.kind === "command" ? a.item.title.localeCompare(b.item.title) : 0) ||
			a.at - b.at,
	);
}

const priorityOf = (item: Item): number => (item.kind === "command" ? item.priority : 0);
