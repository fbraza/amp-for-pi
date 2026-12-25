// A session's panes for amp-layout's tab tests: the coding app's pane ids (the transcript, Amp's Files, the terminals,
// an open file), a pane as a host lists it, and the tree the coding app places them in (README pending beside the
// chat, the terminal below), with the one cast its literal needs (a tree's group ids are branded).

import type { Pane, PaneId, PaneNode } from "@earendil-works/pi-roam/v1/web/layout";

/** A pane id from its text. */
export const paneId = (name: string): PaneId => name as PaneId;

/** The transcript's pane, the one that never closes. */
export const CHAT = paneId("transcript");
/** Amp's Files (`fbraza.amplayout.files`), kept mounted. */
export const FILES = paneId("side:fbraza.amplayout.files");
/** Pi's terminals, kept mounted. */
export const TERMINAL = paneId("side:pi.terminals.pane");
/** A file, pending. */
export const README = paneId("side:pi.files.file/README.md");

/** A pane as a host lists it: titled `title`, closable but the transcript, drawing nothing unless `more` says. */
export function pane(name: PaneId, title: string = name, more: Partial<Pane> = {}): Pane {
	return { pane: name, title, closable: name !== CHAT, content: null, ...more };
}

/** The four panes, Files and the terminal kept mounted, each drawing what `content` makes of its title. */
export function panesOf(content: (title: string) => Pane["content"] = () => null): readonly Pane[] {
	const titled = (name: PaneId, title: string, more: Partial<Pane> = {}) =>
		pane(name, title, { content: content(title), ...more });
	return [
		titled(CHAT, "Chat"),
		titled(FILES, "Files", { keepMounted: true }),
		titled(TERMINAL, "Terminals", { keepMounted: true }),
		titled(README, "README.md"),
	];
}

/** The tree the coding app places them in: README pending beside the chat, the terminal below. */
export const TREE = {
	kind: "split",
	direction: "column",
	shares: [0.7, 0.3],
	children: [
		{
			kind: "split",
			direction: "row",
			shares: [0.5, 0.5],
			children: [
				{ kind: "group", paneGroup: "g1", tabs: [CHAT], active: CHAT, pending: null },
				{ kind: "group", paneGroup: "g2", tabs: [FILES, README], active: README, pending: README },
			],
		},
		{ kind: "group", paneGroup: "g3", tabs: [TERMINAL], active: TERMINAL, pending: null },
	],
} as unknown as PaneNode;
