// The history's gathering's pace (pure, tested alone): how long to wait before waking one more worker, so that no more
// than `limit` were woken within `window` (a woken worker idles that long before it stops).

/** How long to wait from `now` before one more wake, given the times of the wakes so far (`woken`, oldest first). */
export function duePlan(woken: readonly number[], now: number, limit: number, window: number): number {
	const within = woken.filter((at) => at > now - window);
	if (within.length < limit) return 0;
	// The oldest of the last `limit` wakes leaves the window first.
	const oldest = within[within.length - limit]!;
	return Math.max(0, oldest + window - now);
}
