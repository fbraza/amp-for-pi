// The window's title bar beside Amp's layout: none. Amp's app has no bar row: its rail, its sidebar and its tabs reach
// the window's top. While the coding app shows this plugin's rail in a sidebar (`useRailShown`), a desktop draws no bar
// of its own (the macOS and Windows apps' form, `desktop`), and a bar sharing the app's top row (a browser's or the
// Radius shell's, `row`) keeps only its row (the app lays its tabs out by it), without the account, the Plugins chip
// and the connection, which the rail shows (`rail-foot.tsx`). Elsewhere (a phone, another app, the plugin's rail not on
// the page) the built-in bar, as it is.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { TitleBarViewProps } from "@earendil-works/pi-roam/v1/web/chrome";
import { useLayoutEffect, useSyncExternalStore } from "react";

/** How many of this plugin's rails stand in a sidebar now, the rail's root while known, and who listens. */
let shown = 0;
let root: WorkspaceId | undefined;
const listeners = new Set<() => void>();
const changed = () => {
	for (const listener of listeners) listener();
};

/**
 * While mounted and `on`, this plugin's rail stands in the coding app's sidebar. Told before the first paint, so the
 * built-in bar never shows for a frame above the layout.
 */
export function useRailMark(on: boolean): void {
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

/** Whether this plugin's rail stands in a sidebar on the page. */
export function useRailShown(): boolean {
	return useSyncExternalStore(
		subscribe,
		() => shown > 0,
		() => false,
	);
}

/** While mounted, `place` is the rail's root: where the rail's foot reads this device's name. */
export function useShareRoot(place: WorkspaceId): void {
	useLayoutEffect(() => {
		root = place;
		changed();
		return () => {
			if (root === place) root = undefined;
			changed();
		};
	}, [place]);
}

/** The rail's root, while a rail stands on the page. */
export function useSharedRoot(): WorkspaceId | undefined {
	return useSyncExternalStore(
		subscribe,
		() => root,
		() => undefined,
	);
}

const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};

export function AmpTitleBar(props: TitleBarViewProps) {
	const rail = useRailShown();
	const { BuiltIn } = props;
	if (!rail || props.form === "phone") return <BuiltIn {...props} />;
	if (props.form === "row") return <BuiltIn {...props} account={null} connection={null} plugins={null} />;
	return null;
}
