// The sidebar's view as stored on a device: today's names, and the sessions' first name, stored before the rename.
import assert from "node:assert/strict";
import { it } from "node:test";
import { viewOf } from "../rail/view.ts";

it("reads a stored view, the sessions' first name as the sessions, anything else as none", () => {
	assert.equal(viewOf("sessions"), "sessions");
	assert.equal(viewOf("tree"), "tree");
	assert.equal(viewOf("threads"), "sessions", "stored before the rename");
	assert.equal(viewOf("inbox"), undefined);
	assert.equal(viewOf(1), undefined);
});
