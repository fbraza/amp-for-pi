// The palette's ordering (`palette/results.ts`, over the groups of `palette/sections.ts`), as Amp's palette orders its
// results: Recent and the groups with no query, the best matches by type with one, each filter its type alone.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type CommandItem, type Offered, readQuery, resultsOf, type WorkspaceItem } from "../palette/results.ts";
import { sectionOf } from "../palette/sections.ts";

const command = (key: string, title: string, more: Partial<CommandItem> = {}): CommandItem => ({
	kind: "command",
	key,
	title,
	terms: [],
	section: sectionOf(key),
	priority: 0,
	...more,
});

const workspace = (kind: WorkspaceItem["kind"], key: string, title: string, touchedAt?: number): WorkspaceItem => ({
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
	],
	sessions: [
		workspace("session", "s1", "Removed Steam games", 10),
		workspace("session", "s2", "CLI nested commands", 30),
		workspace("session", "s3", "Lettre du Père Noël", 20),
	],
	spaces: [workspace("space", "w1", "Research")],
	current: "s2" as WorkspaceId,
};

const keys = (filter: Parameters<typeof resultsOf>[0], query: string, offered = OFFERED) =>
	resultsOf(filter, query, offered).map((row) => `${row.heading ?? "-"}:${row.item.key}`);

it("lists Recent, newest first without the session in view, then the commands by group, with no query", () => {
	assert.deepEqual(keys("all", ""), [
		"recent:s3",
		"recent:s1",
		"views:pi.files.browse",
		"global:pi.coding.new-session",
		"session:pi.sessions.rename",
		"session:pi.sessions.delete",
		"panes:pi.layout.split-right",
		"navigation:pi.layout.next-tab",
		"plugins:pi.chrome.plugins",
		"plugins:fbraza.amplayout.measures",
	]);
});

it("puts strong commands, then titles holding the query and Search messages…, then weak matches", () => {
	assert.deepEqual(keys("all", "rem"), [
		// "Remove session", a search term's substring: strong, a Command.
		"commands:pi.sessions.delete",
		"sessions:s1",
		"-:search-messages",
		// "Rename session" holds r…e…m in order: weak.
		"commands:pi.sessions.rename",
	]);
	// No title holds the query: a view stays in Views, and Search messages… heads Prompt.
	assert.deepEqual(keys("all", "browse"), ["views:pi.files.browse", "prompt:search-messages"]);
});

it("keeps each filter's type alone, a leading > read as a Commands query", () => {
	assert.deepEqual(keys("sessions", ""), ["-:s2", "-:s3", "-:s1", "-:w1"]);
	assert.deepEqual(keys("sessions", "noel"), ["-:s3"]);
	assert.deepEqual(keys("sessions", "zzz"), ["-:search-messages"]);
	assert.deepEqual(
		keys("commands", ""),
		keys("all", "").filter((key) => !key.startsWith("recent:")),
	);
	assert.deepEqual(keys("commands", "split"), ["panes:pi.layout.split-right"]);
	assert.deepEqual(readQuery(" > split ", "all"), { filter: "commands", query: "split" });
	assert.deepEqual(readQuery("rem", "sessions"), { filter: "sessions", query: "rem" });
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
