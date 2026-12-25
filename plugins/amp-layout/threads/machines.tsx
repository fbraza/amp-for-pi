// The machines sessions work on, as the layout draws them: their names, which one is this device and which are SSH
// hosts (`useMachineNames`, read once at the rail's root), a machine's icon by its kind, as Amp marks a thread's
// executor (`MachineIcon`), and a row's lead, that icon pulsing while the row works (`RowLead`, Amp's running icon).
// The sidebar's rows and groups, the thread card, the palette and the thread tab draw them.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import { SshHost } from "@earendil-works/pi-roam/v1/ssh";
import { useMessages, useThings } from "@earendil-works/pi-roam/v1/web";
import { useMachines } from "@earendil-works/pi-roam/v1/web/environments";
import { useMemo } from "react";
import { DeviceIcon, OrbIcon, RunnerIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import styles from "../styles/machines.module.css";
import { leadingEmoji } from "./leading-emoji.ts";

/** The machines' names, which of them Pi Roam itself runs on (`ready` once that is known), and which are SSH hosts. */
export type Machines = {
	readonly names: ReadonlyMap<string, string>;
	readonly here: ReadonlySet<string>;
	readonly ready: boolean;
	readonly ssh: ReadonlySet<string>;
};

export function useMachineNames(root: WorkspaceId): Machines {
	const machines = useMachines(root);
	const devices = useThings(root, { kind: ThisDevice });
	const hosts = useThings(root, { kind: SshHost });
	const named = machines.kind === "ready" ? machines.rows : undefined;
	const here = devices.kind === "ready" ? devices.rows : undefined;
	const ssh = hosts.kind === "ready" ? hosts.rows : undefined;
	return useMemo(
		() => ({
			names: new Map(named?.map(({ machine, name }) => [machine, name])),
			here: new Set(here?.map(({ thing }) => thing)),
			ready: here !== undefined,
			ssh: new Set(ssh?.map(({ thing }) => thing)),
		}),
		[named, here, ssh],
	);
}

/** A machine's name as the layout says it: its own, else "Another machine" (also while the names load). */
export function useMachineName(machine: string, machines: Machines): string {
	const { t } = useMessages(messages);
	return machines.names.get(machine) ?? t("otherMachine");
}

/**
 * A machine's icon by its kind, as Amp marks a thread's executor: this device a laptop, an SSH host a runner, any other
 * kind (a VM, a cloud machine) an orb. A machine named with a leading emoji shows the emoji instead.
 */
export function MachineIcon({
	machine,
	machines,
	decorative = false,
}: {
	readonly machine: string;
	readonly machines: Machines;
	/** Inside a control already named (a group's header, a subagent's row): no name of its own. */
	readonly decorative?: boolean;
}) {
	const name = useMachineName(machine, machines);
	const kind = kindOf(machine, machines);
	const Icon = KIND_ICONS[kind];
	const named = decorative ? { "aria-hidden": true } : { "aria-label": name, role: "img", title: name };
	return (
		<span className={styles.machine} data-amp-machine={kind} {...named}>
			{leadingEmoji(name)?.emoji ?? <Icon />}
		</span>
	);
}

const KIND_ICONS = { device: DeviceIcon, runner: RunnerIcon, orb: OrbIcon } as const;

/**
 * A row's lead: the icon of the machine it works on (none while that isn't known), which pulses while the row works as
 * Amp's running icon does (`data-working`, Amp's mark too, which `machines.module.css` animates), whether the row is
 * open or not. A session's and a subagent's alike.
 */
export function RowLead({
	machine,
	machines,
	working,
	decorative = false,
}: {
	readonly machine: string | undefined;
	readonly machines: Machines;
	readonly working: boolean;
	/** As `MachineIcon`'s: inside a control already named. */
	readonly decorative?: boolean;
}) {
	return (
		<span className={styles.lead} data-amp-lead="" data-working={working ? "" : undefined}>
			{machine === undefined ? null : <MachineIcon decorative={decorative} machine={machine} machines={machines} />}
		</span>
	);
}

/** A machine's kind, as its icon shows it. */
export function kindOf(machine: string, machines: Machines): "device" | "runner" | "orb" {
	return machines.here.has(machine) ? "device" : machines.ssh.has(machine) ? "runner" : "orb";
}
