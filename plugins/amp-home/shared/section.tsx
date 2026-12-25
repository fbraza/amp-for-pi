// A section of the home page as Amp draws one: a small grey label over a hairline, an optional link at its end, then
// its rows, one hairline under each. Only Needs you is a card (`sessions/needs-you.tsx`).
import { type ReactNode, useId } from "react";
import styles from "../styles/home.module.css";

export function Section({
	part,
	label,
	end,
	children,
}: {
	/** The section's name for styles, tests and pictures (`data-amp-home-section`). */
	readonly part: string;
	readonly label: string;
	/** What stands at the label's end (Earlier's All sessions). */
	readonly end?: ReactNode;
	readonly children: ReactNode;
}) {
	const id = useId();
	return (
		<section aria-labelledby={id} className={styles.section} data-amp-home-section={part}>
			<div className={styles.label}>
				<h2 className={styles.labelText} id={id}>
					{label}
				</h2>
				{end}
			</div>
			<ul className={styles.rows}>{children}</ul>
		</section>
	);
}
