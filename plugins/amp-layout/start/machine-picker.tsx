// The start screen's machine picker, "Choose a machine…" (⌃M, Amp's "Choose Where to Run…"): its trigger in the
// composer's footer says the machine the session will work on, its icon, its name and its section ("INRAE-macbook ·
// This device", "SteamDeck · Other machines"; no section where it is the name, "This device"); its card lists the
// machines the person may see at the sidebar's root under This device and Other machines (`shared/machine-kind.ts`). A
// machine's line says how many folders and projects the screen knows on it (`folders.ts`' `countsOf`); one not the
// person's to use, or where agents may not work, shows why and can't be picked. One offline is tried again as the card
// opens and at a pick (`reaching.ts`): it says "Connecting…" meanwhile, and a pick of it waits for the try, picked once
// it reached the machine, left as it was otherwise. A machine's name is its name in Pi: renaming it there (its
// Settings) renames it here, and changes its icon where the name says what it is.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { useMessages, usePopup } from "@earendil-works/pi-roam/v1/web";
import { useMachines } from "@earendil-works/pi-roam/v1/web/environments";
import { type Ref, useEffect, useImperativeHandle, useMemo, useState } from "react";
import { kindOf, LOOK_ICONS, useMachineNames } from "../sessions/machines.tsx";
import { CheckLineIcon } from "../shared/icons.tsx";
import { type MachineLook, type MachineSection, SECTIONS } from "../shared/machine-kind.ts";
import { messages } from "../shared/messages.ts";
import styles from "../styles/start.module.css";
import { ChooseMachine } from "./commands.ts";
import { countsOf, type Known } from "./folders.ts";
import { useReaching } from "./reaching.ts";
import {
	type PaletteGroup,
	type PaletteItem,
	type PickerHandle,
	PickerTrigger,
	StartPalette,
} from "./start-palette.tsx";

/** A machine's row. */
type MachineItem = PaletteItem & {
	readonly machine: MachineId;
	readonly section: MachineSection;
	readonly look: MachineLook;
	/** Its line: its folders and projects, why it can't be picked, or that it is offline or being tried. */
	readonly line: string;
	/** Offline: Pi's last connect to it failed (a pick tries it again). */
	readonly offline: boolean;
	readonly current: boolean;
};

/** The picker (see the file's head): `value` the machine shown (none while it loads), `onPick` a pick. */
export function MachinePicker({
	workspace,
	value,
	known,
	onPick,
	handle,
}: {
	readonly workspace: WorkspaceId;
	readonly value: MachineId | undefined;
	readonly known: Known;
	readonly onPick: (machine: MachineId) => void;
	readonly handle: Ref<PickerHandle>;
}) {
	const { t } = useMessages(messages);
	const popup = usePopup();
	const [query, setQuery] = useState("");
	useImperativeHandle(handle, () => ({ open: () => popup.onOpenChange(true) }), [popup]);
	// Closed however: it opens again with nothing typed.
	useEffect(() => {
		if (!popup.open) setQuery("");
	}, [popup.open]);
	const held = useMachines(workspace);
	const machines = useMachineNames(workspace);
	const rows = held.kind === "ready" ? held.rows : undefined;
	// The offline machines the person could pick once reached, tried again while the card is open.
	const offline = useMemo(
		() => (rows ?? []).filter((row) => row.status !== "ready" && pickable(row)).map((row) => row.machine),
		[rows],
	);
	// An offline machine picked, waiting for its try: picked once reached, forgotten when the try fails or the card
	// closes.
	const [waiting, setWaiting] = useState<MachineId>();
	useEffect(() => {
		if (!popup.open) setWaiting(undefined);
	}, [popup.open]);
	const { trying, ask } = useReaching(workspace, offline, popup.open, (machine, reached) => {
		if (machine !== waiting) return;
		setWaiting(undefined);
		if (!reached) return;
		popup.onOpenChange(false);
		onPick(machine);
	});
	const items = useMemo(
		() =>
			(rows ?? []).map((row): MachineItem => {
				const { section, look } = kindOf(row.machine, machines, row.name);
				const counts = countsOf(known, row.machine);
				const why =
					row.access !== "use" ? t("machineNotYours") : !row.agentsWork ? t("machineNoAgents") : undefined;
				const down = why === undefined && row.status !== "ready";
				return {
					key: row.machine,
					label: row.name,
					machine: row.machine,
					section,
					look,
					line:
						why ??
						(!down
							? t("machineCounts", counts.folders, counts.projects)
							: trying.has(row.machine)
								? t("machineConnecting")
								: t("machineOffline")),
					offline: down,
					disabled: why !== undefined,
					current: row.machine === value,
				};
			}),
		[rows, machines, known, value, trying, t],
	);
	const words = query.trim().toLowerCase();
	const groups = SECTIONS.map(
		(section): PaletteGroup<MachineItem> => ({
			key: section,
			title: t(SECTION_WORDS[section]),
			items: items.filter(
				(item) => item.section === section && (words === "" || item.label.toLowerCase().includes(words)),
			),
		}),
	);
	const current = items.find((item) => item.current);
	const Icon = current === undefined ? undefined : LOOK_ICONS[current.look];
	const name = current?.label ?? t("machine");
	const section = current === undefined ? undefined : t(SECTION_WORDS[current.section]);
	return (
		<StartPalette
			command={ChooseMachine.id}
			groups={groups}
			onPick={(item) => {
				// Offline: tried again, the card open saying so until the try ends (`useReaching`'s `onTried`).
				if (item.offline) {
					setWaiting(item.machine);
					if (!trying.has(item.machine)) ask(item.machine);
					return;
				}
				popup.onOpenChange(false);
				onPick(item.machine);
			}}
			onQuery={setQuery}
			picker="machine"
			placeholder={t("chooseMachine")}
			popup={popup}
			query={query}
			Row={MachineRow}
			trigger={
				<PickerTrigger
					icon={Icon === undefined ? null : <Icon />}
					label={section === undefined ? t("machine") : t("machineTrigger", name, section)}
					name={name}
					picker="machine"
					// "This device · This device" says nothing twice: the section only where it isn't the name.
					quiet={section === name ? undefined : section}
				/>
			}
		/>
	);
}

/** Whether the person could pick machine `row` once it is reached: theirs to use, agents working there. */
function pickable(row: { readonly access: string; readonly agentsWork: boolean }): boolean {
	return row.access === "use" && row.agentsWork;
}

/** Each section's title. */
const SECTION_WORDS = { "this-device": "sectionThisDevice", other: "sectionOtherMachines" } as const;

/** A machine's row: its icon, its name over its line, a check on the one shown. */
function MachineRow({ item }: { readonly item: MachineItem }) {
	const Icon = LOOK_ICONS[item.look];
	return (
		<>
			<span
				className={item.offline ? `${styles.rowIcon} ${styles.offline}` : styles.rowIcon}
				data-amp-machine={item.look}
			>
				<Icon />
			</span>
			<span
				className={item.offline ? `${styles.rowText} ${styles.offline}` : styles.rowText}
				data-amp-machine-offline={item.offline ? "" : undefined}
			>
				<span className={styles.rowName}>{item.label}</span>
				<span className={styles.rowLine}>{item.line}</span>
			</span>
			<span className={styles.check}>{item.current ? <CheckLineIcon /> : null}</span>
		</>
	);
}
