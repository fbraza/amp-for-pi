// The word check (`words.ts`): a word fails anywhere but where an entry allows it, and only that stretch of the line.
import assert from "node:assert/strict";
import { it } from "node:test";
import { hitsIn } from "./words.ts";

const lines = (file: string, text: string) => hitsIn(file, text).map((hit) => hit.line);

it("finds the words in any case, inside longer words too, and says where", () => {
	assert.deepEqual(hitsIn("plugins/amp-layout/shared/messages.ts", 'a: "Sessions",\nb: "New thread",'), [
		{ file: "plugins/amp-layout/shared/messages.ts", line: 2, text: 'b: "New thread",' },
	]);
	assert.deepEqual(lines("plugins/x.ts", "Threads\nthreadsPlugin\nEFFORT\nrevived\nsession"), [1, 2, 3, 4]);
});

it("lets an allowed stretch stand in its own file alone, and fails a word beside it", () => {
	const view = "plugins/amp-layout/rail/view.ts";
	assert.deepEqual(lines(view, '\tif (value === "threads") return "sessions";'), []);
	assert.deepEqual(lines(view, '\tif (value === "threads") return "thread";'), [1]);
	assert.deepEqual(lines("plugins/amp-layout/rail/rail.tsx", 'if (value === "threads")'), [1]);
	assert.deepEqual(lines("plugins/amp-layout/CHANGELOG.md", "- Threads now fold."), []);
	assert.deepEqual(lines("AGENTS.md", "| session | thread, chat | a list's row |"), []);
	assert.deepEqual(lines("AGENTS.md", "| `plugins/amp-layout/` | the threads sidebar |"), [1]);
	assert.deepEqual(lines("AGENTS.md", "| a map | the thread sidebar |"), [1], "only the Never column's list of words");
});
