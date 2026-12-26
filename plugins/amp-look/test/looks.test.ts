// The head script that writes `<html>`'s words before the page's first paint: a script's text, which nothing else
// runs before a page does.
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { LOOK_HEAD_SCRIPT } from "../look/head-script.ts";
import { REMEMBERED_LOOKS } from "../look/remembered.ts";

/** `data-amp-look` after the head script ran in a page whose storage answers `kept` for the looks (`null`: nothing). */
function drawn(kept: () => string | null): string | undefined {
	const dataset: { ampLook?: string } = {};
	runInNewContext(LOOK_HEAD_SCRIPT, {
		localStorage: { getItem: (key: string) => (key === REMEMBERED_LOOKS ? kept() : null) },
		document: { documentElement: { dataset } },
	});
	return dataset.ampLook;
}

it("draws the remembered look before the first paint, and nothing else", () => {
	const refused = () => {
		throw new Error("refused");
	};
	for (const [kept, look] of [
		[() => "skin shapes", "skin shapes"],
		// Only the words that name a part, in their order.
		[() => "shapes <b> skin", "skin shapes"],
		[() => "", undefined],
		// This browser has seen no look yet: the icons alone.
		[() => null, "icons"],
		// The browser refuses its storage: the page is left alone.
		[refused, undefined],
	] as const) {
		assert.equal(drawn(kept), look);
	}
});
