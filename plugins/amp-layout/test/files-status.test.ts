// The Files view's git logic, pure: `git status --porcelain=v2 -z` read into entries (every record kind, renames and
// copies with their old path, paths with spaces, a cut output), and a row's state from them as Amp's file tree draws
// it (its four kinds, folders holding changes, whole untracked and ignored folders, repositories of their own, files
// and folders no longer on disk).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GitEntry } from "../contract.ts";
import { parseStatus } from "../files/git-status.ts";
import { ghostsIn, indexRepo, markOf, rowGit } from "../files/row-status.ts";

/** A record of kind `1` for `path` with status `xy`. */
const one = (xy: string, path: string) => `1 ${xy} N... 100644 100644 100644 a1 b2 ${path}`;
/** A rename or a copy (`2`) from `from` to `path`. */
const two = (xy: string, score: string, path: string, from: string) =>
	`2 ${xy} N... 100644 100644 100644 a1 b2 ${score} ${path}\0${from}`;
/** An output of `records`, each ending in NUL as git ends them. */
const output = (...records: string[]) => records.map((record) => `${record}\0`).join("");
const lines = (entries: readonly GitEntry[]) =>
	entries.map((entry) => `${entry.change}${entry.staged ? "+" : ""} ${entry.path}`);

describe("parseStatus", () => {
	it("reads every record kind", () => {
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
			two("R.", "R100", "new name.txt", "old name.txt"),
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
	});

	it("never takes a rename's old path for a record of its own", () => {
		const out = output(two("R.", "R100", "b.txt", "? looks like untracked"), one(".M", "c.txt"));
		assert.deepEqual(lines(parseStatus(out, false)), ["renamed+ b.txt", "modified c.txt"]);
	});

	it("drops the record a cut output stops in, and reads an empty output as none", () => {
		const out = `${output(one(".M", "a.ts"), "? b/")}1 M. N... 100644 100644 100644 a1 b2 hal`;
		assert.deepEqual(lines(parseStatus(out, true)), ["modified a.ts", "untracked b/"]);
		assert.deepEqual(parseStatus("", false), []);
	});

	it("skips a record too short to hold a path", () => {
		assert.deepEqual(lines(parseStatus(output("1 .M N...", one(".M", "ok.ts")), false)), ["modified ok.ts"]);
	});
});

describe("markOf", () => {
	it("folds git's changes into Amp's four kinds", () => {
		assert.equal(markOf("added"), "added");
		assert.equal(markOf("copied"), "added");
		assert.equal(markOf("untracked"), "added");
		assert.equal(markOf("deleted"), "deleted");
		assert.equal(markOf("renamed"), "renamed");
		assert.equal(markOf("modified"), "modified");
		assert.equal(markOf("type_changed"), "modified");
		assert.equal(markOf("unmerged"), "modified");
		assert.equal(markOf("ignored"), undefined);
	});
});

describe("rowGit", () => {
	const entries = parseStatus(
		output(
			one(".M", "src/app.ts"),
			one("A.", "src/new.ts"),
			one(".D", "old/a.ts"),
			one(".D", "old/deep/b.ts"),
			one(".D", "lib/gone.ts"),
			one(".M", "lib/kept.ts"),
			two("R.", "R100", "docs/guide.md", "guide.md"),
			"? drafts/",
			"? tools/vendor/",
			"? nested/",
			"! node_modules/",
			"! .DS_Store",
			"! build/out/",
		),
		false,
	);
	const index = indexRepo(entries, ["nested"]);
	const shown = (path: string, folder = false) => {
		const git = rowGit(index, path, folder);
		return git.ignored ? "ignored" : (git.mark ?? "clean");
	};

	it("reads a file's own change in Amp's kinds", () => {
		assert.equal(shown("src/app.ts"), "modified");
		assert.equal(shown("src/new.ts"), "added");
		assert.equal(shown("old/a.ts"), "deleted");
		assert.equal(shown("docs/guide.md"), "renamed");
		assert.equal(shown("README.md"), "clean");
	});

	it("gives a folder the kind every change below it shares, modified where they differ", () => {
		assert.equal(shown("src", true), "modified", "modified and added below");
		assert.equal(shown("old", true), "deleted", "only deleted files below: Amp's D");
		assert.equal(shown("old/deep", true), "deleted");
		assert.equal(shown("lib", true), "modified");
		assert.equal(shown("docs", true), "renamed");
		assert.equal(shown("", true), "modified", "the root holds them all");
		assert.equal(shown("srcx", true), "clean", "a sibling with the same start holds nothing");
		assert.equal(shown("src/app.ts", true), "modified", "a submodule's folder takes its own change");
	});

	it("gives everything below an untracked folder its kind", () => {
		assert.equal(shown("drafts", true), "added");
		assert.equal(shown("drafts/a/b.md"), "added");
		assert.equal(shown("tools", true), "added", "holding an untracked folder");
		assert.equal(shown("tools/vendor/x.js"), "added");
		assert.equal(shown("tools/other.js"), "clean");
	});

	it("dims what is ignored, and everything below an ignored folder", () => {
		assert.equal(shown("node_modules", true), "ignored");
		assert.equal(shown("node_modules/pkg/index.js"), "ignored");
		assert.equal(shown(".DS_Store"), "ignored");
		assert.equal(shown("build", true), "clean", "holding an ignored folder is no change");
		assert.equal(shown("build/out/x.js"), "ignored");
	});

	it("shows a repository of its own plain, with all below it", () => {
		assert.equal(shown("nested", true), "clean", "not untracked");
		assert.equal(shown("nested/src/a.ts"), "clean");
		assert.equal(shown("", true), "modified", "nor counted in the root");
		const only = indexRepo(parseStatus(output("? inner/"), false), ["inner"]);
		assert.equal(rowGit(only, "", true).mark, undefined, "a root holding only a nested repository is clean");
	});

	it("lists files and folders no longer on disk in their folders", () => {
		assert.deepEqual(
			[...ghostsIn(index, "")],
			[
				["old", "directory"],
				["lib", "directory"],
			],
		);
		assert.deepEqual(
			[...ghostsIn(index, "old")],
			[
				["a.ts", "file"],
				["deep", "directory"],
			],
		);
		assert.deepEqual([...ghostsIn(index, "old/deep")], [["b.ts", "file"]]);
		assert.deepEqual([...ghostsIn(index, "lib")], [["gone.ts", "file"]]);
		assert.deepEqual([...ghostsIn(index, "src")], []);
	});

	it("takes a file deleted, then made again untracked, for added", () => {
		const again = indexRepo(parseStatus(output(one("D.", "a.ts"), "? a.ts"), false), []);
		assert.equal(rowGit(again, "a.ts", false).mark, "added");
	});
});
