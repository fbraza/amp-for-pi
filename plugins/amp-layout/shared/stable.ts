// The same array while its content is the same: a list derived at each render (a listing's folders, the subagents at
// work) stays one value for the effects, memos and holds that depend on it, as reports change their source at nearly
// every step.
import { useMemo } from "react";

/** `strings`, the same array as long as they are the same strings in the same order. */
export function useStableStrings<S extends string>(strings: readonly S[]): readonly S[] {
	// One string for the content, whatever the strings hold (a path may hold any character but NUL).
	const key = JSON.stringify(strings);
	return useMemo(() => JSON.parse(key) as readonly S[], [key]);
}
