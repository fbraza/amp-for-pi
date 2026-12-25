// Amp's tips: a short label beside a control under the pointer (Elanor's tooltip, which the Amp look draws as Amp's).
import { Tooltip } from "@earendil-works/elanor-react";
import type { ReactElement, ReactNode } from "react";

/** `trigger` with `children` in it, `label` in a tip at its `side`. */
export function Tip({
	label,
	side,
	trigger,
	children,
}: {
	readonly label: string;
	readonly side: "inline-end" | "top";
	readonly trigger: ReactElement;
	readonly children?: ReactNode;
}) {
	return (
		<Tooltip.Root>
			<Tooltip.Trigger render={trigger}>{children}</Tooltip.Trigger>
			<Tooltip.Portal>
				<Tooltip.Positioner side={side}>
					<Tooltip.Popup data-amp-tip="">{label}</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}
