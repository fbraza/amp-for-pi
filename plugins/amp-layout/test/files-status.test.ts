// The Files view's git logic, pure: `git status --porcelain=v2 -z` read into entries (every record kind, renames and
// copies with their old path, paths with spaces, a cut output), and a row's state from them as Amp's file tree draws
// it (its four kinds, folders holding changes, whole untracked and ignored folders, repositories of their own). What
// is no longer on disk (`ghostsIn`) is `files-tree.test.ts`'s.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { GitEntry } from "../contract.ts";
import { parseStatus } from "../files/git-status.ts";
import { indexRepo, rowGit } from "../files/row-status.ts";

/** A record of kind `1` for `path` with status `xy`. */
const one = (xy: string, path: string) => `1 ${xy} N... 100644 100644 100644 a1 b2 ${path}`;
/** A rename or a copy (`2`) from `from` to `path`. */
const two = (xy: string, score: string, path: string, from: string) =>
	`2 ${xy} N... 100644 100644 100644 a1 b2 ${score} ${path}\0${from}`;
/** An output of `records`, each ending in NUL as git ends them. */
const output = (...records: string[]) => records.map((record) => `${record}\0`).join("");
const lines = (entries: readonly GitEntry[]) =>
	entries.map((entry) => `${entry.change}${entry.staged ? "+" : ""} ${entry.path}`);

it("parseStatus reads every record kind, a rename's old path never a record, and drops a cut output's last record", () => {
	const out = output(
		"# branch.oid abc",
		"# branch.head main",
		one(".M", "src/a b.ts"),
		one("M.", "staged.ts"),
		one("MM", "both.ts"),
		one("A.", "new.ts"),
		one("AM", "new then edited.ts"),
		one(".D", "gone.ts"),
		one("D.", "removed.ts"),
		one("MD", "edited then gone.ts"),
		one(".T", "link"),
		two("R.", "R100", "new name.txt", "? looks like untracked"),
		two("RM", "R90", "moved.ts", "src/moved.ts"),
		two("C.", "C75", "copy.ts", "orig.ts"),
		"u UU N... 100644 100644 100644 100644 a b c conflict.ts",
		"? docs/",
		"? notes.md",
		"! node_modules/",
		"! .DS_Store",
	);
	assert.deepEqual(lines(parseStatus(out, false)), [
		"modified src/a b.ts",
		"modified+ staged.ts",
		"modified+ both.ts",
		"added+ new.ts",
		"added+ new then edited.ts",
		"deleted gone.ts",
		"deleted+ removed.ts",
		"deleted+ edited then gone.ts",
		"type_changed link",
		"renamed+ new name.txt",
		"renamed+ moved.ts",
		"copied+ copy.ts",
		"unmerged conflict.ts",
		"untracked docs/",
		"untracked notes.md",
		"ignored node_modules/",
		"ignored .DS_Store",
	]);
	const cut = `${output(one(".M", "a.ts"), "? b/")}1 M. N... 100644 100644 100644 a1 b2 hal`;
	assert.deepEqual(lines(parseStatus(cut, true)), ["modified a.ts", "untracked b/"]);
	assert.deepEqual(parseStatus("", false), []);
});

it("rowGit reads a row's state: its own, a folder's from below, a whole folder's, ignored, a repository of its own", () => {
	const entries = parseStatus(
		output(
			one(".M", "src/app.ts"),
			one("A.", "src/new.ts"),
			one(".D", "old/a.ts"),
			one(".D", "old/deep/b.ts"),
			two("R.", "R100", "docs/guide.md", "guide.md"),
			"? drafts/",
			"? tools/vendor/",
			"? nested/",
			"! node_modules/",
			"! build/out/",
		),
		false,
	);
	const index = indexRepo(entries, ["nested"]);
	/** Each row: its path, whether it is a folder, what it shows, why. */
	const rows: readonly (readonly [string, boolean, string, string])[] = [
		["src/app.ts", false, "modified", "a file's own change"],
		["src/new.ts", false, "added", "a file's own change"],
		["docs/guide.md", false, "renamed", "a file's own change"],
		["README.md", false, "clean", "no change"],
		["src", true, "modified", "modified and added below: they differ"],
		["old", true, "deleted", "only deleted files below: Amp's D"],
		["", true, "modified", "the root holds them all"],
		["srcx", true, "clean", "a sibling with the same start holds nothing"],
		["drafts/a/b.md", false, "added", "below an untracked folder"],
		["tools", true, "added", "holding an untracked folder"],
		["tools/other.js", false, "clean", "beside an untracked folder"],
		["node_modules/pkg/index.js", false, "ignored", "below an ignored folder"],
		["build", true, "clean", "holding an ignored folder is no change"],
		["nested", true, "clean", "a repository of its own: not untracked"],
		["nested/src/a.ts", false, "clean", "below a repository of its own"],
	];
	for (const [path, folder, shown, why] of rows) {
		const git = rowGit(index, path, folder);
		assert.equal(git.ignored ? "ignored" : (git.mark ?? "clean"), shown, `${path}: ${why}`);
	}
	const only = indexRepo(parseStatus(output("? inner/"), false), ["inner"]);
	assert.equal(rowGit(only, "", true).mark, undefined, "a root holding only a nested repository is clean");
	const again = indexRepo(parseStatus(output(one("D.", "a.ts"), "? a.ts"), false), []);
	assert.equal(rowGit(again, "a.ts", false).mark, "added", "deleted, then made again untracked");
});
