// The window's title bar beside Amp's layout: none. Amp's app has no bar row: its icon strip, its sidebar and its tabs
// reach the window's top. While the coding app shows this plugin's icon strip in a sidebar (`useStripShown`,
// `shared-rail.ts`), a desktop draws no bar of its own (the macOS and Windows apps' form, `desktop`), and a bar sharing
// the app's top row (a browser's or the Radius shell's, `row`) keeps only its row (the app lays its tabs out by it),
// without the account, the Plugins chip and the connection, which the icon strip shows (`rail-foot.tsx`), and without
// the screen's name the coding app gives it while the sidebar is folded (its `RailHidden`: for Pi a folded sidebar
// hides its rail; Amp's icon strip stays, and Amp names no screen at the top). Elsewhere (a phone, another app, the
// plugin's icon strip not on the page) the built-in bar, as it is.
import type { TitleBarViewProps } from "@earendil-works/pi-roam/v1/web/chrome";
import { useStripShown } from "./shared-rail.ts";

export function AmpTitleBar(props: TitleBarViewProps) {
	const strip = useStripShown();
	const { BuiltIn } = props;
	if (!strip || props.form === "phone") return <BuiltIn {...props} />;
	if (props.form === "row") return <BuiltIn {...props} account={null} connection={null} plugins={null} title={null} />;
	return null;
}
