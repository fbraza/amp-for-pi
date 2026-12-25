// The home page (`AmpHomeApp`), a global app: centred, the main column three quarters wide beside the side's quarter
// (below it on a narrow screen, `home.module.css`). The head (`head.tsx`) over Needs you, Working now and Earlier
// (`sessions/`), beside Plan limits and Your Pi (`side/`). It reads no path or focus: named on a workspace it draws the
// same. A reader not present at Pi (a guest of a place below) gets the head alone: the rest lives in Pi.
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { type AppProps, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { Earlier } from "../sessions/earlier.tsx";
import { useSections } from "../sessions/lists.ts";
import { NeedsYou } from "../sessions/needs-you.tsx";
import { useProjectOf } from "../sessions/projects.ts";
import { WorkingNow } from "../sessions/working-now.tsx";
import { PlanLimits } from "../side/plan-limits.tsx";
import { YourPi } from "../side/your-pi.tsx";
import styles from "../styles/home.module.css";
import { Head } from "./head.tsx";

/** What the page reads of Pi: whether the reader is present there, and its id. */
const INFO = ["info"] as const;

export function AmpHomeView(_props: AppProps) {
	const held = useWorkspace(PI_WORKSPACE, INFO);
	const info = held.kind === "ready" ? held.held.data.info : undefined;
	const pi = info?.present === true ? info.workspace : undefined;
	const { needing, working, earlier, ready } = useSections();
	const projectOf = useProjectOf(
		pi,
		[...needing.map(({ row }) => row), ...working, ...earlier].map((row) => row.parent),
	);
	return (
		<div className={styles.page} data-amp-home="">
			<div className={styles.inner}>
				<Head pi={pi} waiting={needing.length} working={working.length} />
				{info?.present === false ? null : (
					<div className={styles.columns}>
						<div className={styles.main}>
							<NeedsYou needing={needing} projectOf={projectOf} />
							<WorkingNow projectOf={projectOf} working={working} />
							<Earlier earlier={earlier} pi={pi} projectOf={projectOf} ready={ready} />
						</div>
						{pi === undefined ? null : (
							<aside className={styles.side}>
								<PlanLimits pi={pi} />
								<YourPi pi={pi} />
							</aside>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
