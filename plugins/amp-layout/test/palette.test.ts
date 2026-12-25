// The palette's ordering (`palette/results.ts`) and its groups (`palette/sections.ts`), as Amp's palette orders its
// results: Recent and the groups with no query, the best matches by type with one, each filter its type alone.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type CommandItem, type Offered, type PlaceItem, RECENT, readQuery, resultsOf } from "../palette/results.ts";
import { sectionOf } from "../palette/sections.ts";

const command = (key: string, title: string, more: Partial<CommandItem> = {}): CommandItem => ({
	kind: "command",
	key,
	title,
	terms: [],
	section: sectionOf(key),
	priority: 0,
	prompt: false,
	...more,
});

const place = (kind: PlaceItem["kind"], key: string, title: string, touchedAt?: number): PlaceItem => ({
	kind,
	key: key as WorkspaceId,
	title,
	...(touchedAt === undefined ? {} : { touchedAt }),
});

const OFFERED: Offered = {
	commands: [
		command("pi.coding.new-session", "New session", { priority: 1 }),
		command("pi.files.browse", "Browse files"),
		command("pi.sessions.rename", "Rename session"),
		command("pi.sessions.delete", "Delete session", { terms: ["Remove session"] }),
		command("pi.layout.split-right", "Split right"),
		command("pi.layout.next-tab", "Next tab"),
		command("pi.chrome.plugins", "Plugins"),
		command("fbraza.amplayout.measures", "Amp layout: Window measures"),
		command("other.prompt", "Ask about", { prompt: true }),
	],
	sessions: [
		place("session", "s1", "Removed Steam games", 10),
		place("session", "s2", "CLI nested threads", 30),
		place("session", "s3", "Lettre du Père Noël", 20),
	],
	spaces: [place("space", "w1", "Research")],
	projects: [place("project", "p1", "Cite"), place("project", "p2", "Agents")],
	current: "s2" as WorkspaceId,
};

const keys = (filter: Parameters<typeof resultsOf>[0], query: string, offered = OFFERED) =>
	resultsOf(filter, query, offered).map((row) => `${row.heading ?? "-"}:${row.item.key}`);

it("places Pi's commands in Amp's groups, by id then by plugin, and any other plugin's in Plugins", () => {
	assert.equal(sectionOf("pi.files.browse"), "views");
	assert.equal(sectionOf("pi.terminals.open"), "views");
	assert.equal(sectionOf("pi.terminals.paste"), "thread");
	assert.equal(sectionOf("pi.sessions.rename"), "thread");
	assert.equal(sectionOf("pi.sessions.switch"), "global");
	assert.equal(sectionOf("pi.layout.split-right"), "panes");
	assert.equal(sectionOf("pi.layout.next-tab"), "navigation");
	assert.equal(sectionOf("pi.chrome.plugins"), "plugins");
	assert.equal(sectionOf("pi.chrome.theme"), "global");
	assert.equal(sectionOf("pi.someday.anything"), "global");
	assert.equal(sectionOf("fbraza.amplayout.measures"), "plugins");
});

it("lists Recent, newest first without the session in view, then the commands by group, with no query", () => {
	assert.deepEqual(keys("all", ""), [
		"recent:s3",
		"recent:s1",
		"views:pi.files.browse",
		"global:pi.coding.new-session",
		"thread:pi.sessions.rename",
		"thread:pi.sessions.delete",
		"panes:pi.layout.split-right",
		"navigation:pi.layout.next-tab",
		"plugins:pi.chrome.plugins",
		"plugins:fbraza.amplayout.measures",
	]);
});

it("shows at most six recent sessions", () => {
	const sessions = Array.from({ length: 9 }, (_, at) => place("session", `s${at}`, `Session ${at}`, at));
	const recent = resultsOf("all", "", { ...OFFERED, sessions, current: undefined }).filter(
		(row) => row.heading === "recent",
	);
	assert.equal(recent.length, RECENT);
	assert.equal(recent[0]?.item.key, "s8");
});

it("puts strong commands, then titles holding the query and Search Threads…, then weak matches and Prompt", () => {
	assert.deepEqual(keys("all", "rem"), [
		// "Remove session", a search term's substring: strong, a Command.
		"commands:pi.sessions.delete",
		"threads:s1",
		"-:search-threads",
		// "Rename session" holds r…e…m in order: weak.
		"commands:pi.sessions.rename",
		"prompt:other.prompt",
	]);
	const search = resultsOf("all", "rem", OFFERED).find((row) => row.item.kind === "search");
	assert.equal(search?.withQuery, true);
});

it("keeps a view in Views, and heads Prompt with Search Threads… when no title holds the query", () => {
	assert.deepEqual(keys("all", "browse"), ["views:pi.files.browse", "prompt:search-threads", "-:other.prompt"]);
});

it("keeps each filter's type alone", () => {
	assert.deepEqual(keys("projects", ""), ["-:p1", "-:p2"]);
	assert.deepEqual(keys("projects", "ag"), ["-:p2"]);
	assert.deepEqual(keys("threads", ""), ["-:s2", "-:s3", "-:s1", "-:w1"]);
	assert.deepEqual(keys("threads", "noel"), ["-:s3"]);
	assert.deepEqual(keys("threads", "zzz"), ["-:search-threads"]);
	assert.deepEqual(
		keys("commands", ""),
		keys("all", "").filter((key) => !key.startsWith("recent:")),
	);
	assert.deepEqual(keys("commands", "split"), ["panes:pi.layout.split-right"]);
});

it("ranks a command's title before a search term's, then by priority", () => {
	const offered: Offered = {
		...OFFERED,
		commands: [
			command("pi.a.one", "Session tools", { terms: [] }),
			command("pi.a.two", "Tools", { terms: ["Session"] }),
			command("pi.a.three", "Session start", { priority: 2 }),
		],
	};
	assert.deepEqual(
		keys("commands", "session", offered).map((key) => key.split(":")[1]),
		["pi.a.two", "pi.a.three", "pi.a.one"],
	);
});

it("reads a leading > as a Commands query", () => {
	assert.deepEqual(readQuery(" > split ", "all"), { filter: "commands", query: "split" });
	assert.deepEqual(readQuery("rem", "threads"), { filter: "threads", query: "rem" });
});
