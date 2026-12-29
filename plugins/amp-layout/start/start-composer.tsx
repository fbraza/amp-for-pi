// Amp's start screen in place of Pi's (`StartComposer`, `/v1/web/coding`): the Pi mark and "What do you want to do?"
// over the composer, without Pi's sentence of where the session works ("Work without a project") and without the chips
// under the composer (the onboarding's Show me around: the composer takes no `below` slot). Where the session works is
// chosen in the composer's footer, beside the model, as Amp chooses it: the machine (`machine-picker.tsx`, ⌃M) and, on
// it, the project or the folder (`folder-picker.tsx`, ⌃J). On a phone, Pi's own location pill stands for both.
//
// A fork of Pi Roam 1.12.0's `plugins/coding/start-composer.tsx`, which no plugin can wrap (the token has no built-in
// to fall back on): how a send makes the session is Pi's, line for line (`startState`, `useWhenKnown`, `send`: the
// privacy rule, the hand-over of the message and its files, the first-login ask, the refusal by the reader's role, the
// screen's close), so diff that file at each update of Pi Roam. What it leaves out: the rail's selection of the place
// chosen and the opening of its folded levels (the coding rail's own, private; Amp's sidebar draws neither), and Pi's
// place picker where the reader may start no session here (the refusal and its words stay). What it adds: the session
// made starts with nothing read (`sessions/nothing-read.ts`), until Pi does that itself.
//
// Where the session is made and works is Pi's two choices: the place (`where`: the sidebar's root, or a project picked)
// and, at the root, the location picked there (`picked`: a folder or a scratch folder on a machine), untouched until
// the person picks one, so the make sends none and the server takes the Defaults' in effect. The machine shown is the
// location's: a pick of a machine is a scratch folder there; a pick of a project the project's own folder (its
// Defaults'); a pick of a folder or a scratch folder that location at the root.

import { Heading, Text } from "@earendil-works/elanor-react";
import {
	awaitWithContext,
	type Context,
	type Makes,
	mayMake,
	type RolePlaceRow,
	sessionOf,
	type Workspace,
	type WorkspaceId,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";
import { messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import { type MachineId, ThisDevice } from "@earendil-works/pi-roam/v1/environments";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import {
	type LocationChoice,
	type LocationChoiceOrNull,
	type SendPart,
	SessionWorkspace,
} from "@earendil-works/pi-roam/v1/sessions";
import {
	ErrorLine,
	type Held,
	type Hold,
	PiMark,
	useCommand,
	useLinks,
	useMessages,
	useNarrowViewport,
	useRolePlaces,
	useThings,
	useWatch,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import type { StartComposerProps } from "@earendil-works/pi-roam/v1/web/coding";
import {
	firstOffered,
	ModelCommands,
	ModelPicker,
	type SessionModelsHold,
	useSessionModels,
} from "@earendil-works/pi-roam/v1/web/providers";
import {
	FirstLogin,
	LocationCommand,
	LocationPicker,
	MakeDefaultCommand,
	type NearestDefaults,
	useNearestDefaults,
} from "@earendil-works/pi-roam/v1/web/sessions";
import {
	AttachDrop,
	Composer,
	type ComposerHandle,
	type ComposerPart,
	type HandOver,
	type SendHow,
	TranscriptColumn,
} from "@earendil-works/pi-roam/v1/web/transcript";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSharedRoot } from "../rail/shared-rail.ts";
import { useNothingRead } from "../sessions/nothing-read.ts";
import styles from "../styles/start.module.css";
import { ChooseFolder, ChooseMachine } from "./commands.ts";
import { FolderPicker } from "./folder-picker.tsx";
import { useKnown } from "./known.tsx";
import { MachinePicker } from "./machine-picker.tsx";
import type { PickerHandle } from "./start-palette.tsx";

/**
 * What a send starts the session with, as a render knows it: still loading (the place, its rights, its Defaults or the
 * models it gets), refused by the reader's role (the place can't be reached or makes no session for them), refused
 * by an error (its Defaults or its models failed or refused), or ready with the place's Make, the model shown and the
 * location picked.
 */
type StartState =
	| { readonly kind: "waiting" }
	| { readonly kind: "refused"; readonly why: "role" | "error"; readonly error: string }
	| {
			readonly kind: "ready";
			readonly where: WorkspaceId;
			readonly make: MakeTick;
			readonly model: ModelChoice | null;
			readonly location: LocationChoiceOrNull | undefined;
			/** The Defaults the person reads keep sessions Private. */
			readonly private: boolean;
	  };

/** What Make gives on the place's hold. */
type MakeTick = NonNullable<Held<typeof Workspace, readonly []>["can"]["make"]>;

/** The place's hold reads nothing: what the reader may do there (Make, Present). */
const NO_READ = [] as const;

const WAITING: StartState = { kind: "waiting" };

/** The composer's slots: all of them but the chips under it (Show me around, ideas). */
const SLOTS: readonly ComposerPart["slot"][] = ["controls", "footer", "attach", "suggestions"];

/** The start screen (see the file's head): `StartComposer`'s replacement. */
export function AmpStartComposer(props: StartComposerProps) {
	// Keyed by its place: a host placing it at another place starts afresh (the place, its picks, the model).
	return <StartAt key={props.place} {...props} />;
}

/** The start screen at `place` (see `AmpStartComposer`). */
function StartAt({ place, onStarted }: StartComposerProps) {
	const { t } = useMessages(codingMessages);
	// Where a folder is picked and projects are listed: the sidebar's root; outside the app, the screen's place.
	const root = useSharedRoot() ?? place;
	// Where the session is made: the screen's place until the person picks another.
	const [where, setWhere] = useState(place);
	const held = useWorkspace(where, NO_READ);
	// What the reader may make there (Present's): a session only where it offers the session kind.
	const makes = useWatch(held.kind === "ready" ? held.held.can.present?.makes : undefined);
	const offered = useSessionModels(where, "new");
	const models = offered.kind === "ready" ? offered.rows : undefined;
	const nearest = useNearestDefaults(where);
	const defaults = nearest.kind === "ready" ? nearest.defaults : undefined;
	// This device implements the machine interface: its thing's id is a machine's (a `null` location's machine).
	const devices = useThings(where, DEVICE);
	const device = devices.kind === "ready" ? (devices.rows[0]?.thing as MachineId | undefined) : undefined;
	// Untouched, the model shows the nearest readable Defaults' one, else the first one the nearest provider offers, and
	// that is what the make sends.
	const [model, setModel] = useState<ModelChoice | null | undefined>(undefined);
	const shownModel = model === undefined ? (defaults?.model ?? firstOffered(models)) : model;
	// Where it works: the location in effect at the chosen place (its Defaults') until the person picks one there.
	const [picked, setPicked] = useState<{ readonly at: WorkspaceId; readonly location: LocationChoice }>();
	const location = picked?.at === where ? picked.location : undefined;
	// Whether a send found no model: the first-login ask shows from then on.
	const [askedModel, setAskedModel] = useState(false);
	const screen = useScreen();
	const links = useLinks();
	const narrow = useNarrowViewport();
	const start = startState(held, makes, nearest, offered, t("cantStartHere"), { where, model: shownModel, location });
	const whenKnown = useWhenKnown(start.kind === "waiting" ? undefined : start);
	const nothingRead = useNothingRead();
	// A session not made yet has no run to steer or wait for: `how` means nothing here. The composer hands the message
	// itself over (`handOver`, always given outside a session): `parts` go unread.
	const send = async (_parts: readonly SendPart[], _how: SendHow, context: Context, handOver?: HandOver) => {
		// The place of this send, as the person saw it when sending; the screen it was sent from.
		const asked = where;
		const closing = screen.current.signal;
		// Closing the screen ends the wait (nothing was made yet): the message goes back with why.
		const known = await whenKnown(withAbortSignal(closing, context)).catch((error: unknown) => {
			throw closing.aborted ? new Error(t("startClosed")) : error;
		});
		if (known.kind === "refused") throw new Error(known.error);
		// The person picked another place while this send waited for the first one's answers.
		if (known.where !== asked) throw new Error(t("cantStartHere"));
		// A session with no model could only fail its first run: the message stays, the first-login ask shows.
		if (known.model === null) {
			setAskedModel(true);
			throw new Error(t("chooseModelFirst"));
		}
		const { workspace } = await known.make.makeWorkspace(
			{
				kind: SessionWorkspace.name,
				name: t("sessionName"),
				input: {
					model: known.model,
					...(known.private ? { shared: false } : {}),
					// Left out while untouched: the server then takes the Defaults' preset.
					...(known.location === undefined ? {} : { location: known.location }),
					nameFromFirstMessage: true,
				},
			},
			context,
		);
		// The message goes into it whether the screen still shows or not; the session opens only while it does.
		const session = sessionOf(workspace);
		// Not Pi's: its first answer unread until shown (`sessions/nothing-read.ts`).
		await nothingRead(session, context);
		handOver?.(session);
		if (closing.aborted) return;
		if (onStarted === undefined) links.open({ kind: "workspace", workspace: session });
		else onStarted(session);
	};
	// The location shown: the person's pick here, else the Defaults' (`null`: a scratch folder on This device).
	const shownLocation = location === undefined ? defaults?.location : location;
	// The folder the completions read there: a scratch folder has none yet (`null`: This device's home).
	const shownFolder =
		shownLocation?.kind === "folder" ? shownLocation.location : shownLocation === undefined ? undefined : null;
	// The machine it works on: the location's (`null`: This device); none while either loads.
	const shownMachine =
		shownLocation === undefined
			? undefined
			: shownLocation === null
				? device
				: shownLocation.kind === "folder"
					? shownLocation.location.machine
					: shownLocation.machine;
	const picks = useMemo(
		() => ({
			/** A project: the session is made there, in its own folder. */
			onProject: (project: WorkspaceId) => {
				setWhere(project);
				setPicked(undefined);
			},
			/** A folder or a scratch folder on a machine, at the sidebar's root. */
			onLocation: (choice: LocationChoice) => {
				setWhere(root);
				setPicked({ at: root, location: choice });
			},
			/** Change location… in the command menu: another location at the place chosen, as Pi's keeps it. */
			onPlaceLocation: (choice: LocationChoice) => setPicked({ at: where, location: choice }),
		}),
		[where, root],
	);
	const known = useKnown(root);
	const machinePicker = useRef<PickerHandle>(null);
	const folderPicker = useRef<PickerHandle>(null);
	useCommand(ChooseMachine, narrow ? undefined : () => machinePicker.current?.open());
	useCommand(ChooseFolder, narrow ? undefined : () => folderPicker.current?.open());
	const footer = (
		<>
			<ModelPicker addProvidersAt={where} models={models} onChange={setModel} value={shownModel} variant="ghost" />
			{narrow ? (
				shownLocation === undefined ? null : (
					<LocationPicker
						look="pill"
						onChange={picks.onLocation}
						takes="choice"
						value={shownLocation}
						workspace={root}
					/>
				)
			) : (
				<>
					<MachinePicker
						handle={machinePicker}
						known={known.known}
						onPick={(machine) => {
							if (machine !== shownMachine) picks.onLocation({ kind: "scratch", machine });
						}}
						value={shownMachine}
						workspace={root}
					/>
					<FolderPicker
						handle={folderPicker}
						known={known.known}
						location={shownLocation}
						machine={shownMachine}
						onLocation={picks.onLocation}
						onProject={picks.onProject}
						root={root}
						where={where}
					/>
				</>
			)}
		</>
	);
	// Where the composer writes: the chosen place, its completions' files where the session would work there.
	const writes = useMemo(() => ({ workspace: where }), [where]);
	// The composer's handle, for files dropped anywhere on the block.
	const composer = useRef<ComposerHandle>(null);
	if (start.kind === "refused" && start.why === "role")
		return (
			<TranscriptColumn>
				<NoStart root={root} where={where} />
			</TranscriptColumn>
		);
	return (
		<AttachDrop to={composer}>
			<TranscriptColumn>
				<div className={styles.startComposer} data-amp-start="" data-coding-start-composer={place}>
					<ModelCommands models={models} onChange={setModel} value={shownModel ?? null} />
					<MakeDefaultCommand models={models} value={shownModel} workspace={where} />
					{shownLocation === undefined ? null : (
						<LocationCommand
							kind="start"
							onChange={picks.onPlaceLocation}
							value={shownLocation}
							workspace={where}
						/>
					)}
					{known.collectors}
					<div className={styles.startHead}>
						<PiMark size={52} />
						<Heading level={2}>{t("whatToDo")}</Heading>
						{/* Why no session starts at this place (the pickers stay, to pick another). */}
						<ErrorLine text={start.kind === "refused" ? start.error : undefined} />
					</div>
					{askedModel ? (
						<div className={styles.startLogin} data-coding-start-login="">
							<FirstLogin workspace={where} />
						</div>
					) : null}
					<Composer
						draft={`start/${place}`}
						footer={footer}
						location={shownFolder}
						ref={composer}
						send={send}
						slots={SLOTS}
						where={writes}
					/>
				</div>
			</TranscriptColumn>
		</AttachDrop>
	);
}

/** What `makes` asks the places of: where a session may be made. */
const MAKES_SESSION = { makes: SessionWorkspace } as const;

/** Every place the reader has a role in, whatever they may make there. */
const ANY_PLACE = {} as const;

/**
 * The start screen where the reader's role makes no session at `where`: the mark and why. Where they may start one
 * nowhere, the screen at the sidebar's root has nothing for them: it opens the first of their places below it instead
 * (`firstPlace`), in place of this screen in the history, so Back doesn't come back to it.
 */
function NoStart({ root, where }: { readonly root: WorkspaceId; readonly where: WorkspaceId }) {
	const { t } = useMessages(codingMessages);
	const places = useRolePlaces(root, MAKES_SESSION);
	const nowhere = places.kind === "ready" && places.rows.length === 0;
	const shared = useRolePlaces(root, ANY_PLACE);
	const first = nowhere && where === root && shared.kind === "ready" ? firstPlace(shared.rows, root) : undefined;
	const links = useLinks();
	useEffect(() => {
		if (first !== undefined) links.replace({ kind: "workspace", workspace: first });
	}, [first, links]);
	// Nothing drawn while it may still go on to a place: no explanation flashing before it.
	const going = where === root && (places.kind === "loading" || (nowhere && shared.kind === "loading"));
	if (going || first !== undefined) return null;
	return (
		<div className={styles.startComposer} data-coding-start-denied="">
			<div className={styles.startHead}>
				<PiMark size={52} />
				<Heading level={2}>{t("cantStartTitle")}</Heading>
				<Text className={styles.startWhy} render={<p />}>
					{t("cantStartWhy")}
				</Text>
			</div>
		</div>
	);
}

/**
 * The first of `rows` (places with a role, as `RolePlaces` has them) below `root`, among the topmost ones (a place
 * inside another of them left out: a project shared whole opens as the project), by their path's names; none without
 * one.
 */
function firstPlace(rows: readonly RolePlaceRow[], root: WorkspaceId): WorkspaceId | undefined {
	const below = new Set(rows.filter((row) => row.workspace !== root).map((row) => row.workspace));
	let first: { readonly workspace: WorkspaceId; readonly key: string } | undefined;
	for (const row of rows) {
		if (!below.has(row.workspace)) continue;
		if (row.path.some((step) => step.workspace !== row.workspace && below.has(step.workspace))) continue;
		const key = row.path.map((step) => step.name).join(" › ");
		if (first === undefined || key.localeCompare(first.key) < 0) first = { workspace: row.workspace, key };
	}
	return first?.workspace;
}

/** What the screen asks the place's things: This device's row. */
const DEVICE = { kind: ThisDevice } as const;

/** The screen's life, one controller per mount: aborted once it closes (see `send`). */
function useScreen(): RefObject<AbortController> {
	const screen = useRef(BEFORE_MOUNT);
	useEffect(() => {
		const open = new AbortController();
		screen.current = open;
		return () => open.abort();
	}, []);
	return screen;
}

/** What the screen is before its first commit: never aborted (no send starts before it). */
const BEFORE_MOUNT = new AbortController();

/**
 * What a send at `where` starts with (see `StartState`): a place refused, failed or making no session for the reader
 * refuses at once, whatever still loads; failed Defaults refuse (their privacy and model are unknown), and so do models
 * refused or failed (nothing would answer); else it waits for what still loads.
 */
function startState(
	held: Hold<typeof Workspace, readonly []>,
	makes: Makes | undefined,
	nearest: NearestDefaults,
	offered: SessionModelsHold,
	cantStart: string,
	chosen: {
		readonly where: WorkspaceId;
		readonly model: ModelChoice | null;
		readonly location: LocationChoiceOrNull | undefined;
	},
): StartState {
	switch (held.kind) {
		case "unavailable":
			return { kind: "refused", why: "role", error: held.why ?? cantStart };
		case "failed":
			return refusedBy(held.error);
		case "loading":
			return nearest.kind === "failed" ? refusedBy(nearest.error) : WAITING;
	}
	const { make, present } = held.held.can;
	const role: StartState = { kind: "refused", why: "role", error: cantStart };
	if (make === undefined || present === undefined) return role;
	if (makes !== undefined && !mayMake(makes, SessionWorkspace)) return role;
	if (nearest.kind === "failed") return refusedBy(nearest.error);
	// The models refused or failed: no model to answer the first message, said rather than waited for.
	if (offered.kind === "failed") return refusedBy(offered.error);
	if (offered.kind === "unavailable") return refusedBy(offered.why);
	if (makes === undefined || nearest.kind === "loading" || offered.kind === "loading") return WAITING;
	return { kind: "ready", ...chosen, make, private: nearest.defaults?.shared === false };
}

/** A start refused by an error, `error` its words. */
function refusedBy(error: string): StartState {
	return { kind: "refused", why: "error", error };
}

/**
 * `value` as the last commit has it, once it is known: a call while it is `undefined` (still loading) waits until a
 * commit knows it; `context`'s end ends the wait.
 */
function useWhenKnown<T>(value: T | undefined): (context: Context) => Promise<T> {
	const latest = useRef(value);
	const waiting = useRef(new Set<() => void>());
	useLayoutEffect(() => {
		latest.current = value;
		if (value !== undefined) for (const wake of [...waiting.current]) wake();
	});
	return useCallback(async (context: Context) => {
		while (latest.current === undefined) {
			const { promise, resolve } = Promise.withResolvers<void>();
			waiting.current.add(resolve);
			try {
				await awaitWithContext(promise, context);
			} finally {
				waiting.current.delete(resolve);
			}
		}
		return latest.current;
	}, []);
}
