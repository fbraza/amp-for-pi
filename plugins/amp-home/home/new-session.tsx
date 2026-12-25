// New session: makes a session and opens it, as the Amp layout's new thread in a place's group does
// (`plugins/amp-layout/threads/threads.tsx`, `NewThreadThere`): the nearest Session defaults' model (else the first
// offered), Private as they say, named by its first message, its folder as the defaults say. It starts where the
// sidebar's New thread starts, the project of the person's last session (the layout's `useLastProject`), else the Pi.
// Until it can be made there (still loading, no right to make, no model yet), the press opens the coding app's start
// screen at that place, which says why.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { ErrorLine, useAction, useLinks, useMessages, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { firstOffered, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { PlusIcon } from "../../amp-layout/shared/icons.tsx";
import { useLastProject } from "../../amp-layout/threads/last-project.ts";
import { messages } from "../shared/messages.ts";
import { DEFAULT } from "../shared/opens.ts";
import styles from "../styles/home.module.css";

const NO_READ = [] as const;

export function NewSession({ pi }: { readonly pi: WorkspaceId }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const place = useLastProject(pi) ?? pi;
	const held = useWorkspace(place, NO_READ);
	const make = held.kind === "ready" ? held.held.can.make : undefined;
	const nearest = useNearestDefaults(place);
	const offered = useSessionModels(place, "new");
	const action = useAction();
	const defaults = nearest.kind === "ready" ? nearest.defaults : undefined;
	const chosen = defaults?.model ?? firstOffered(offered.kind === "ready" ? offered.rows : undefined);
	const start = () =>
		links.open({ kind: "workspace", workspace: pi }, { kind: "app", app: CodingApp, piece: ["~new", place] });
	return (
		<div className={styles.newSession}>
			<button
				className={styles.newButton}
				data-amp-home-new=""
				disabled={action.pending}
				onClick={() => {
					if (make === undefined || nearest.kind !== "ready" || offered.kind !== "ready" || chosen === null)
						return start();
					void action.run(async (ctx) => {
						const { workspace } = await make.makeWorkspace(
							{
								kind: SessionWorkspace.name,
								name: t("newSessionName"),
								input: {
									model: chosen,
									...(defaults?.shared === false ? { shared: false } : {}),
									nameFromFirstMessage: true,
								},
							},
							ctx,
						);
						links.open({ kind: "workspace", workspace }, DEFAULT);
					});
				}}
				type="button"
			>
				<PlusIcon />
				{t("newSession")}
			</button>
			<ErrorLine text={action.error} />
		</div>
	);
}
