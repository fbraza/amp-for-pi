// `git status --porcelain=v2 -z` read into entries (`GitEntry`): pure, so a test feeds it git's own bytes. With `-z`
// each record ends in NUL and paths are never quoted; a rename or a copy (`2`) carries its old path as the next record.
// Headers (`#`, asked with `--branch`) are skipped. A record cut by the output bound is dropped, never half read.

import type { GitChange, GitEntry } from "../contract.ts";

/** The fields before the path in each record kind: `1` has 8, `2` 9 (its score), `u` 10. */
const FIELDS: Readonly<Record<string, number>> = { "1": 8, "2": 9, u: 10 };

/**
 * Entries of `output` (see the file's head); `cut`: the output was stopped mid-record, whose last record is dropped.
 */
export function parseStatus(output: string, cut: boolean): GitEntry[] {
	const records = output.split("\0");
	// A complete output ends in NUL (an empty last piece); a cut one's last piece is partial.
	if (cut || records.at(-1) === "") records.pop();
	const entries: GitEntry[] = [];
	for (let at = 0; at < records.length; at++) {
		const record = records[at] ?? "";
		const kind = record[0];
		if (kind === "?") entries.push({ path: record.slice(2), change: "untracked", staged: false });
		else if (kind === "!") entries.push({ path: record.slice(2), change: "ignored", staged: false });
		else if (kind === "1" || kind === "2" || kind === "u") {
			const path = afterFields(record, FIELDS[kind] ?? 0);
			// A rename's or a copy's old path is a record of its own, read or not.
			if (kind === "2") at++;
			if (path === undefined || path === "") continue;
			const xy = record.slice(2, 4);
			entries.push(kind === "u" ? { path, change: "unmerged", staged: false } : { path, ...changeOf(xy) });
		}
	}
	return entries;
}

/**
 * The change an `XY` pair says against the last commit, as a diff of the work tree with `HEAD` names it: a file gone
 * from disk is deleted, one new to the index added (staged then edited, still added), a rename or a copy so, a type
 * change so, anything else modified.
 */
function changeOf(xy: string): { readonly change: GitChange; readonly staged: boolean } {
	const index = xy[0] ?? ".";
	const worktree = xy[1] ?? ".";
	const staged = index !== ".";
	if (worktree === "D") return { change: "deleted", staged };
	const change = INDEX_FIRST[index] ?? (index === "T" || worktree === "T" ? "type_changed" : "modified");
	return { change, staged };
}

/** The index's letters that say the change whatever the work tree did since. */
const INDEX_FIRST: Readonly<Record<string, GitChange>> = {
	A: "added",
	R: "renamed",
	C: "copied",
	D: "deleted",
};

/** What follows the first `count` space-separated fields of `record` (the path, which may hold spaces). */
function afterFields(record: string, count: number): string | undefined {
	let from = 0;
	for (let field = 0; field < count; field++) {
		const space = record.indexOf(" ", from);
		if (space < 0) return undefined;
		from = space + 1;
	}
	return record.slice(from);
}
