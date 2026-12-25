// What the palette lists for a filter and a query, in Amp's order (its command palette's root layer), over what the page
// offers: the commands handled where the focus was, the sessions (Amp's threads), the workspaces (its spaces) and the
// projects. Matching is Pi's own scale (`rankLabel`, the command menu's and the mentions'): exact 100, a prefix 80, the
// query's words starting the label's 60, a substring 50, the characters in order 1 to 20. A command matches by its title
// or a search term, ties going to the title, then to the higher priority, then by title, as Pi's menu ranks them.
//
// - All, no query: Recent (the six sessions touched last, the one in view left out), then the commands by group
//   (`sections.ts`), each group in the walk's order (the nearest scope's first).
// - All, a query: the commands matching strongly (a substring or better: Views keep their group, the rest are
//   Commands), the sessions and spaces whose title holds the query (Threads & Spaces), "Search Threads… <query>", the
//   commands matching weakly, the other sessions and spaces matching, then Prompt (the commands taking the query). With
//   no title holding the query and no weak command, the matching sessions follow the commands and "Search Threads…"
//   heads Prompt. At most 20 sessions and spaces.
// - Commands: their groups, a query ranking them (each keeps its group). A query starting with ">" is a Commands query.
// - Threads And Spaces: the sessions by recency then the spaces, a query ranking them, at most 50, no headings; no match
//   offers "Search Threads… <query>".
// - Projects: the projects, a query ranking them, no headings.
//
// Pure: the palette (`palette.tsx`) draws what this answers.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { rankLabel } from "@earendil-works/pi-roam/v1/mentions";
import { SECTIONS, type Section } from "./sections.ts";

/** The palette's filters, its chips. */
export const FILTERS = ["all", "commands", "threads", "projects"] as const;

export type Filter = (typeof FILTERS)[number];

/** A command the palette offers: its id, its words, its group; `prompt`: it takes the query (`forQuery`). */
export type CommandItem = {
	readonly kind: "command";
	readonly key: string;
	readonly title: string;
	readonly terms: readonly string[];
	readonly section: Section;
	readonly priority: number;
	readonly prompt: boolean;
};

/** A session, a workspace (a space) or a project the palette offers, by its title; a session by when it was touched. */
export type PlaceItem = {
	readonly kind: "session" | "space" | "project";
	readonly key: WorkspaceId;
	readonly title: string;
	readonly touchedAt?: number;
};

export type Item = CommandItem | PlaceItem;

/** "Search Threads… <query>": the palette's message search, which lists the hits in its place. */
export type SearchItem = { readonly kind: "search"; readonly key: "search-threads" };

/** A group's heading: a command group, or one of the palette's own. */
export type Heading = Section | "recent" | "commands" | "threads" | "prompt";

/** A row: what it shows, and the group it opens (`undefined`: it stays in the group above, no heading of its own). */
export type Row = {
	readonly item: Item | SearchItem;
	readonly heading: Heading | undefined;
	/** Whether the row carries the query (Prompt's commands, Search Threads…). */
	readonly withQuery: boolean;
};

/** What the palette offers now. `current`: the session in view, which Recent leaves out. */
export type Offered = {
	readonly commands: readonly CommandItem[];
	readonly sessions: readonly PlaceItem[];
	readonly spaces: readonly PlaceItem[];
	readonly projects: readonly PlaceItem[];
	readonly current?: WorkspaceId | undefined;
};

/** How many sessions Recent shows, Amp's. */
export const RECENT = 6;

const SEARCH: SearchItem = { kind: "search", key: "search-threads" };

/** The filter and query the field's text means: a leading ">" asks for the commands. */
export function readQuery(text: string, filter: Filter): { readonly filter: Filter; readonly query: string } {
	const trimmed = text.trim();
	return trimmed.startsWith(">") ? { filter: "commands", query: trimmed.slice(1).trim() } : { filter, query: trimmed };
}

/** The rows for `filter` and `query` (already read by `readQuery`) over `offered`. */
export function resultsOf(filter: Filter, query: string, offered: Offered): readonly Row[] {
	const listed = offered.commands.filter((command) => !command.prompt);
	switch (filter) {
		case "commands":
			return query === "" ? grouped(listed) : ranked(listed, query).map(({ item }) => row(item, item.section));
		case "projects":
			return placesFor(offered.projects, query).map((item) => row(item, undefined));
		case "threads": {
			const places = placesFor([...byRecency(offered.sessions), ...offered.spaces], query).slice(0, 50);
			if (places.length === 0 && query !== "") return [{ item: SEARCH, heading: undefined, withQuery: true }];
			return places.map((item) => row(item, undefined));
		}
		case "all":
			return query === "" ? [...recent(offered), ...grouped(listed)] : everything(query, listed, offered);
	}
}

/** All with a query (see the file's head). */
function everything(query: string, listed: readonly CommandItem[], offered: Offered): readonly Row[] {
	const places = ranked([...byRecency(offered.sessions), ...offered.spaces], query).slice(0, 20);
	const commands = ranked(listed, query);
	const strong = commands.filter(({ score }) => score >= SUBSTRING);
	const weak = commands.filter(({ score }) => score < SUBSTRING);
	const titled = places.filter(({ score }) => score >= SUBSTRING);
	const others = places.filter(({ score }) => score < SUBSTRING);
	const commandRow = ({ item }: Ranked<CommandItem>) => row(item, item.section === "views" ? "views" : "commands");
	const prompts = offered.commands
		.filter((command) => command.prompt)
		.map((item, at) => ({ item, heading: at === 0 ? ("prompt" as const) : undefined, withQuery: true }));
	if (titled.length === 0 && weak.length === 0)
		return [
			...strong.map(commandRow),
			...places.map(({ item }, at) => row(item, at === 0 ? "threads" : undefined)),
			{ item: SEARCH, heading: "prompt", withQuery: true },
			...prompts.map((each) => ({ ...each, heading: undefined })),
		];
	return [
		...strong.map(commandRow),
		...titled.map(({ item }, at) => row(item, at === 0 ? "threads" : undefined)),
		// In the titles' group, else in the strong commands' (Amp's empty section): no heading of its own.
		{ item: SEARCH, heading: undefined, withQuery: true },
		...weak.map(commandRow),
		...others.map(({ item }, at) => row(item, at === 0 ? "threads" : undefined)),
		...prompts,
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

/** `places` for a query: as given without one, else those matching, the best first (ties keep their order). */
function placesFor(places: readonly PlaceItem[], query: string): readonly PlaceItem[] {
	return query === "" ? places : ranked(places, query).map(({ item }) => item);
}

/** A row opening `heading`'s group; the group of the row above it when that is the same (the palette draws one). */
function row(item: Item, heading: Heading | undefined): Row {
	return { item, heading, withQuery: false };
}

/** Newest touched first. */
function byRecency(sessions: readonly PlaceItem[]): readonly PlaceItem[] {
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
