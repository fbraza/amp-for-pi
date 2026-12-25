// Amp's fold: a group's rows slide up under its header and fade as it folds, and come down again as it opens. While
// folded they are not drawn; while folding they stay, inert, until the motion is over. Clipped only while it moves: at
// rest what reaches outside its rows (a ring, a subagent's tree line up into its parent's row) shows.
import { type ReactNode, useEffect, useState } from "react";
import styles from "../styles/collapse.module.css";

/** How long the motion lasts, a little over: the rows stay drawn that long after a fold, clipped after an opening. */
const MOTION_MS = 260;

export function Collapse({
	open,
	className,
	children,
}: {
	readonly open: boolean;
	/** The caller's own: how far above its rows the clip reaches (`--amp-collapse-reach`), say. */
	readonly className?: string;
	readonly children: ReactNode;
}) {
	const [kept, setKept] = useState(open);
	const [settled, setSettled] = useState(open);
	// Only a fold or an opening moves: a group drawn open at first (a page's load, a return to the list) just stands.
	const [was, setWas] = useState(open);
	const [moved, setMoved] = useState(false);
	if (was !== open) {
		setWas(open);
		setMoved(true);
		setSettled(false);
	}
	useEffect(() => {
		if (open) setKept(true);
		const timer = setTimeout(() => (open ? setSettled(true) : setKept(false)), MOTION_MS);
		return () => clearTimeout(timer);
	}, [open]);
	if (!open && !kept) return null;
	return (
		<div
			className={className === undefined ? styles.collapse : `${styles.collapse} ${className}`}
			data-amp-collapse={open ? "open" : "closed"}
			data-amp-moves={moved ? "" : undefined}
			data-amp-settled={open && settled ? "" : undefined}
			inert={!open}
		>
			<div className={styles.inner}>{children}</div>
		</div>
	);
}
