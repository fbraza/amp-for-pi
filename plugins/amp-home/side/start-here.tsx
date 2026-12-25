// Start Pi here, Your Pi's last row: the owners' switch making this page what `/` opens for everyone on the Pi (the install's default app,
// `DefaultApp`, whose `set` tick only owners hold, live with the owner flag); off, Pi's Home again (`pi.home.app`). The
// same setting as Start app under This Pi in Preferences. Nothing for anyone else.

import { Switch } from "@earendil-works/elanor-react";
import { DefaultApp } from "@earendil-works/pi-roam/v1";
import { HomeApp } from "@earendil-works/pi-roam/v1/home";
import { ErrorLine, useAction, useHeld, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useId } from "react";
import { AmpHomeApp } from "../contract.ts";
import { messages } from "../shared/messages.ts";
import styles from "../styles/home.module.css";

/** The setting's one value. */
const APP = ["app"] as const;

export function StartHere() {
	const { t } = useMessages(messages);
	const me = useMe();
	const hold = useHeld(DefaultApp, me?.kind === "person" && me.owner ? {} : undefined, APP);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(held);
	const label = useId();
	const line = useId();
	const setter = held?.can.set;
	if (held === undefined || setter === undefined) return null;
	const on = held.data.app === AmpHomeApp;
	return (
		<li className={styles.startHere} data-amp-home-start-row="">
			<div className={styles.switchRow}>
				<span className={styles.itemName} id={label}>
					{t("startHere")}
				</span>
				<Switch.Root
					aria-describedby={line}
					aria-labelledby={label}
					checked={on}
					data-amp-home-start=""
					disabled={action.pending}
					onCheckedChange={(next) =>
						void action.run((ctx) => setter.setApp({ app: next ? AmpHomeApp : HomeApp }, ctx))
					}
				>
					<Switch.Thumb />
				</Switch.Root>
			</div>
			<p className={styles.caption} id={line}>
				{t("startHereLine")}
			</p>
			<ErrorLine text={action.error} />
		</li>
	);
}
