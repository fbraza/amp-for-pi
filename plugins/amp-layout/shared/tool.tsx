// One of Amp's toolbar buttons (`variant: "ghost", size: "iconSm"`, muted): a 26 px ghost button with a 14 px icon, its
// name in a tip below it (`Tip`). The sidebar's toolbar and the Files view's draw them (`tool.module.css`).
import type { ComponentType } from "react";
import styles from "../styles/tool.module.css";
import { Tip } from "./tip.tsx";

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
		<Tip
			label={tip}
			side="bottom"
			trigger={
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
		</Tip>
	);
}
