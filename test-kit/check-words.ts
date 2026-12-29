// `npm run check`'s word check (`words.ts`): every tracked text file of `plugins/`, `test-kit/` and the root's
// `AGENTS.md`, `README.md` and `package.json` (`git ls-files`, so nothing untracked trips it; pictures and other binaries
// left out), each line holding a word the repository no longer says printed as `file:line: text`. Fails on any.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { hitsIn, WORDS } from "./words.ts";

const ROOT = join(import.meta.dirname, "..");
const TEXT = /\.(ts|tsx|js|mjs|css|md|json|txt|html|svg)$/;

const files = execFileSync(
	"git",
	["ls-files", "-z", "--", "plugins", "test-kit", "AGENTS.md", "README.md", "package.json"],
	{
		cwd: ROOT,
		encoding: "utf8",
	},
)
	.split("\0")
	.filter((file) => TEXT.test(file) && !/(^|\/)(node_modules|shots)\//.test(file));

const hits = files.flatMap((file) => hitsIn(file, readFileSync(join(ROOT, file), "utf8")));
if (hits.length > 0) {
	for (const hit of hits) console.error(`${hit.file}:${hit.line}: ${hit.text}`);
	console.error(
		`\n${hits.length} line(s) say a word this repository no longer says (${WORDS.source}; AGENTS.md, "Words"): use Pi's word, or, for a name that is not ours to change, add a narrow entry with its reason to ALLOWED in test-kit/words.ts.`,
	);
	process.exit(1);
}
console.log(`words: ${files.length} files, none says ${WORDS.source}`);
