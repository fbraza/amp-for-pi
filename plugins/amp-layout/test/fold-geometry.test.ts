// The fold motion's arithmetic (`fold-geometry.ts`): where each part starts from, how a card's content is cut.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	type Box,
	clipAtStart,
	contentShift,
	foldOf,
	grow,
	insetsIn,
	sameBox,
	shiftBetween,
	toDevice,
} from "../rail/fold-geometry.ts";

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });

/** A card in the macOS app: open beside the list, folded wider and lower (its tabs on the toggle's row). */
const open = box(312, 40, 1276, 896);
const folded = box(60, 80, 1276, 896);

it("tells which way the sidebar went, and nothing where it stayed", () => {
	assert.equal(foldOf(false, true), "folding");
	assert.equal(foldOf(true, false), "opening");
	assert.equal(foldOf(true, true), undefined);
});

it("starts a part where it was drawn, on the screen's pixels, and leaves one that barely moved", () => {
	assert.deepEqual(shiftBetween(open, folded, 2), { x: 252, y: -40 });
	assert.deepEqual(shiftBetween(box(10.3, 0, 20, 10), box(0, 0, 10, 10), 2), { x: 10.5, y: 0 });
	assert.equal(shiftBetween(box(0.2, 0.3, 10, 10), box(0, 0, 10, 10), 1), undefined);
	assert.equal(toDevice(1.26, 4), 1.25);
});

it("compares boxes within half a pixel", () => {
	assert.ok(sameBox(open, box(312.4, 40, 1276, 896.3)));
	assert.ok(!sameBox(open, folded));
});

it("places a card's surface in its group, by the distance from each side", () => {
	const group = box(60, 44, 1276, 896);
	assert.deepEqual(insetsIn(folded, group), { top: 36, right: 0, bottom: 0, left: 0 });
	// Opening, the surface starts wider than its group: it reaches out of it.
	assert.deepEqual(insetsIn(folded, box(312, 4, 1276, 896)), { top: 76, right: 0, bottom: 0, left: -252 });
});

it("moves a card's content as the transcript's column does, else as the card's corner", () => {
	const composer = { before: box(560, 820, 1040, 880), after: box(434, 820, 914, 880) };
	assert.deepEqual(contentShift({ before: open, after: folded }, composer, 1), { x: 126, y: 0 });
	assert.deepEqual(contentShift({ before: open, after: folded }, undefined, 1), { x: 252, y: -40 });
});

it("cuts a card's content to the card's old box at the start, never outside the content", () => {
	// Folding: the content, wider now, moved right with its column, is cut at the old left edge, the card's right
	// edge and its old top.
	assert.deepEqual(clipAtStart(open, folded, { x: 126, y: 0 }), { top: 0, right: 126, bottom: 0, left: 126 });
	// Opening: the content, narrower now, moved left, lies within the old box but for the top it rises to.
	assert.deepEqual(clipAtStart(folded, open, { x: -126, y: 0 }), { top: 40, right: 0, bottom: 0, left: 0 });
	assert.deepEqual(grow({ top: 40, right: 0, bottom: 0, left: 0 }, 1), { top: 41, right: 1, bottom: 1, left: 1 });
});
