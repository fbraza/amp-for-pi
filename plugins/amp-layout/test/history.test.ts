// Back and Forward over the tab's history: Forward is open only toward a page, not a closed sheet's stale entry.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { forwardOpen, isSheetState, SHEET_STATE } from "../rail/history.ts";

const entries = ["a", "b", "c"].map((key) => ({ key }));

it("opens Forward toward a page, not toward a closed sheet's entry", () => {
	assert.equal(forwardOpen(entries, 2, new Set()), false, "at the newest entry");
	assert.equal(forwardOpen(entries, 1, new Set()), true);
	assert.equal(forwardOpen(entries, 1, new Set(["c"])), false, "only a sheet's entry ahead");
	assert.equal(forwardOpen(entries, 0, new Set(["b"])), true, "a page beyond the sheet's");
	assert.equal(forwardOpen(entries, -1, new Set()), false, "no current entry");
});

it("knows a sheet's entry by Pi Roam's own marker", () => {
	const sheet = readFileSync(
		fileURLToPath(new URL("../../../node_modules/@earendil-works/pi-roam/src/api/v1/web/sheet.ts", import.meta.url)),
		"utf8",
	);
	assert.match(sheet, new RegExp(`export const SHEET_STATE = "${SHEET_STATE}";`));
	assert.equal(isSheetState({ [SHEET_STATE]: { base: "k" } }), true);
	assert.equal(isSheetState({ other: 1 }), false);
	assert.equal(isSheetState(null), false);
});
