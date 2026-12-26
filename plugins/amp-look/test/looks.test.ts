// The words `<html>` carries, and the head script that writes them before the page's first paint.
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { LOOK_HEAD_SCRIPT } from "../look/head-script.ts";
import { knownLooks, looksOn } from "../look/looks.ts";
import { REMEMBERED_LOOKS } from "../look/remembered.ts";

/** `data-amp-look` after the head script ran in a page whose storage holds `kept` (`null`: nothing). */
function drawn(kept: string | null): string | undefined {
	const dataset: { ampLook?: string } = {};
	runInNewContext(LOOK_HEAD_SCRIPT, {
		localStorage: { getItem: (key: string) => (key === REMEMBERED_LOOKS ? kept : null) },
		document: { documentElement: { dataset } },
	});
	return dataset.ampLook;
}

it("names the parts that are on, in one order", () => {
	assert.equal(looksOn({ skin: "off", shapes: "off", icons: "off" }), "");
	assert.equal(looksOn({ skin: "off", shapes: "on", icons: "off" }), "shapes");
	assert.equal(looksOn({ skin: "on", shapes: "on", icons: "on" }), "skin shapes icons");
});

it("takes only known words from storage", () => {
	assert.equal(knownLooks("shapes skin other"), "skin shapes");
	assert.equal(knownLooks("skinny"), "");
});

it("draws the remembered look before the first paint, and nothing else", () => {
	assert.equal(drawn("skin shapes"), "skin shapes");
	assert.equal(drawn("shapes <b>"), "shapes");
	assert.equal(drawn(""), undefined);
});

it("draws the icons alone where this browser has seen no look yet", () => {
	assert.equal(drawn(null), "icons");
});

it("leaves the page alone where the browser refuses storage", () => {
	const dataset: { ampLook?: string } = {};
	runInNewContext(LOOK_HEAD_SCRIPT, {
		localStorage: {
			getItem: () => {
				throw new Error("refused");
			},
		},
		document: { documentElement: { dataset } },
	});
	assert.equal(dataset.ampLook, undefined);
});
