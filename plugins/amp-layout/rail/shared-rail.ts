// The rail's presence and model, shared with the parts of the page outside it: whether this plugin's icon strip stands
// in a sidebar (the title bar draws none beside it, `title-bar.tsx`), and the sidebar's model (its root), which the
// rail's foot reads this device's name through, the palette the workspaces and their names, the session tab the
// machines. One page-wide store, as the rail mounts once per page; read through `useSyncExternalStore`.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useLayoutEffect, useSyncExternalStore } from "react";

/** How many of this plugin's rails stand in a sidebar now, the sidebar's model (its root) while known, and who listens. */
let shown = 0;
let rail: RailModel | undefined;
const listeners = new Set<() => void>();
const changed = () => {
	for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};

/**
 * While mounted and `on`, this plugin's icon strip stands in the coding app's sidebar. Told before the first paint, so the
 * built-in bar never shows for a frame above the layout.
 */
export function useStripMark(on: boolean): void {
	useLayoutEffect(() => {
		if (!on) return;
		shown += 1;
		changed();
		return () => {
			shown -= 1;
			changed();
		};
	}, [on]);
}

/** Whether this plugin's icon strip stands in a sidebar on the page. */
export function useStripShown(): boolean {
	return useSyncExternalStore(
		subscribe,
		() => shown > 0,
		() => false,
	);
}

/** While mounted, `model` is the rail's (see the file's head). */
export function useShareRail(model: RailModel): void {
	useLayoutEffect(() => {
		rail = model;
		changed();
		return () => {
			if (rail === model) rail = undefined;
			changed();
		};
	}, [model]);
}

/** The sidebar's model, while a rail stands on the page. */
export function useSharedRail(): RailModel | undefined {
	return useSyncExternalStore(
		subscribe,
		() => rail,
		() => undefined,
	);
}

/** The sidebar's root, while a rail stands on the page. */
export function useSharedRoot(): WorkspaceId | undefined {
	return useSharedRail()?.root;
}
