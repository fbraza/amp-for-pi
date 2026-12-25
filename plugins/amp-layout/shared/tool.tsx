// One of Amp's toolbar buttons (`variant: "ghost", size: "iconSm"`, muted): a 26 px ghost button with a 14 px icon, its
// name in a tip below it. The sidebar's toolbar and the Files view's draw them (`threads.module.css`'s `.tool`).
import { Tooltip } from "@earendil-works/elanor-react";
import type { ComponentType } from "react";
import styles from "../styles/threads.module.css";

/** A toolbar button named `label`, its tip `tip` (left out: the label), drawing `icon`. */
export function Tool({
	label,
	tip = label,
	icon: Icon,
	onClick,
	disabled = false,
	primary = false,
	data,
}: {
	readonly label: string;
	readonly tip?: string;
	readonly icon: ComponentType;
	readonly onClick: () => void;
	readonly disabled?: boolean;
	readonly primary?: boolean;
	readonly data?: Readonly<Record<`data-${string}`, string>>;
}) {
	return (
		<Tooltip.Root>
			<Tooltip.Trigger
				render={
					<button
						aria-label={label}
						className={primary ? `${styles.tool} ${styles.primary}` : styles.tool}
						disabled={disabled}
						onClick={onClick}
						type="button"
						{...data}
					/>
				}
			>
				<Icon />
			</Tooltip.Trigger>
			<Tooltip.Portal>
				<Tooltip.Positioner side="bottom">
					<Tooltip.Popup data-amp-tip="">{tip}</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}
