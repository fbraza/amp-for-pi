// The words this repository no longer says (`AGENTS.md`, "Words"): "thread" (Pi's words are session and conversation),
// "effort" (Thinking) and "revived" (the Settled group's, gone), in any case, anywhere in a line. `npm run check` runs
// `test-kit/check-words.ts` over every tracked text file people or agents read or that ships; a line holding one of
// them fails unless an entry of `ALLOWED` names its file and the words on it, each entry with its reason. An allowed
// stretch is taken out of the line before it is looked at again, so a new "thread" beside an allowed one still fails.

/** The words, each found in any case, also inside a longer word (`threadsPlugin`, `data-amp-thread-menu`). */
export const WORDS = /thread|effort|revived/i;

/** Where a word may stand: the files (`file`), the stretch of the line it stands in (`text`), and why. */
export type Allowed = { readonly file: RegExp; readonly text: RegExp; readonly why: string };

export const ALLOWED: readonly Allowed[] = [
	{ file: /(^|\/)CHANGELOG\.md$/, text: /.*/, why: "old changelog entries keep the words of their day" },
	{ file: /(^|\/)THIRD_PARTY_LICENSES\.txt$/, text: /.*/, why: "the licenses as their authors wrote them" },
	{
		file: /^plugins\/amp-layout\/README\.md$/,
		text: /\[Threads\]\(https:\/\/github\.com\/dbachelder\/pi-roam-threads\)|the Threads plugin|snoozed with Threads/,
		why: "the credit to Dan Bachelder's Threads plugin, the list's origin, and how the two plugins live together",
	},
	{
		file: /^plugins\/amp-layout\/AGENTS\.md$/,
		text: /dbachelder\.threads|the Threads plugin/,
		why: "the code taken from the Threads plugin, and how to carry its changes over",
	},
	{
		file: /^plugins\/amp-layout\/sessions\/session-row\.tsx$/,
		text: /the Threads plugin (has|had) it/,
		why: "what the rows keep of the Threads plugin's",
	},
	{
		file: /^(test-kit\/test-pi\.ts|plugins\/amp-look\/screenshots\/take\.ts)$/,
		text: /\(dbachelder\.threads\)/,
		why: "the Threads plugin named as one a picture may load beside ours",
	},
	{
		file: /^plugins\/amp-look\/(styles\/shapes\/sidebar\.css|test\/styles\.test\.ts|AGENTS\.md)$/,
		text: /data-threads-[a-z*]+|\|threads-\)|`?dbachelder\.threads`?/,
		why: "the Threads plugin's own markup, which the look styles where that plugin is on",
	},
	{
		file: /^plugins\/amp-layout\/(tabs\/add-menu\.tsx|styles\/tabs\.module\.css)$/,
		text: /`data-thread-add-tab`/,
		why: 'Amp\'s own DOM name for its "+", which the tabs copy',
	},
	{
		file: /^plugins\/amp-layout\/(rail\/view\.ts|test\/view\.test\.ts)$/,
		text: /"threads"/,
		why: "the sidebar's view as devices stored it before the rename, still read",
	},
	{
		file: /^plugins\/amp-layout\/palette\/(opener|sections)\.ts$/,
		text: /search-threads/,
		why: "Search messages…'s command id, by which Pi keeps people's own keys and switches",
	},
	{
		file: /^AGENTS\.md$/,
		text: /^\| [^|`]+ \| (?:[a-z ]+, )*(?:thread|effort)(?:, [a-z ]+)* \|/,
		why: "the Words table's Never column",
	},
	{ file: /^test-kit\/words(\.test)?\.ts$/, text: /.*/, why: "this check and its test name the words" },
];

/** A line holding a word no entry allows. */
export type Hit = { readonly file: string; readonly line: number; readonly text: string };

/** The lines of `text` (file `file`, its path from the repository's root) holding a word no entry allows. */
export function hitsIn(file: string, text: string): readonly Hit[] {
	const entries = ALLOWED.filter((entry) => entry.file.test(file));
	return text.split("\n").flatMap((line, index) => {
		if (!WORDS.test(line)) return [];
		const rest = entries.reduce(
			(left, entry) => left.replace(new RegExp(entry.text.source, `${entry.text.flags.replace("g", "")}g`), ""),
			line,
		);
		return WORDS.test(rest) ? [{ file, line: index + 1, text: line.trim() }] : [];
	});
}
