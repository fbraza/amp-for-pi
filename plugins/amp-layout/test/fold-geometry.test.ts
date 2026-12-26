// The fold motion's arithmetic (`fold-geometry.ts`): where each part starts from, how a card's content is cut, over
// one card of the macOS app.
import assert from "node:assert/strict";
import { it } from "node:test";
import { type Box, clipAtStart, contentShift, grow, shiftBetween } from "../rail/fold-geometry.ts";

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });

/** A card in the macOS app: open beside the list, folded wider and lower (its tabs on the toggle's row). */
const open = box(312, 40, 1276, 896);
const folded = box(60, 80, 1276, 896);

it("starts each part of a card where it was drawn, and cuts its content to the card's old box", () => {
	// A part starts where it was drawn, on the screen's pixels; one that barely moved stays.
	assert.deepEqual(shiftBetween(open, folded, 2), { x: 252, y: -40 });
	assert.deepEqual(shiftBetween(box(10.3, 0, 20, 10), box(0, 0, 10, 10), 2), { x: 10.5, y: 0 });
	assert.equal(shiftBetween(box(0.2, 0.3, 10, 10), box(0, 0, 10, 10), 1), undefined);
	// The content moves as the transcript's column does, else as the card's corner.
	const composer = { before: box(560, 820, 1040, 880), after: box(434, 820, 914, 880) };
	assert.deepEqual(contentShift({ before: open, after: folded }, composer, 1), { x: 126, y: 0 });
	assert.deepEqual(contentShift({ before: open, after: folded }, undefined, 1), { x: 252, y: -40 });
	// Folding: the content, wider now, moved right with its column, is cut at the old left edge, the card's right
	// edge and its old top. Never outside the content.
	assert.deepEqual(clipAtStart(open, folded, { x: 126, y: 0 }), { top: 0, right: 126, bottom: 0, left: 126 });
	// Opening: the content, narrower now, moved left, lies within the old box but for the top it rises to.
	assert.deepEqual(clipAtStart(folded, open, { x: -126, y: 0 }), { top: 40, right: 0, bottom: 0, left: 0 });
	assert.deepEqual(grow({ top: 40, right: 0, bottom: 0, left: 0 }, 1), { top: 41, right: 1, bottom: 1, left: 1 });
});
