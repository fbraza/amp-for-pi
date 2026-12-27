// The machine picker's tries at the machines Pi says are offline. Pi's "offline" is the outcome of its last connect to
// a machine, kept until a connect succeeds: nothing tries again when the machine comes back (a Steam Deck waking up),
// and a picker that refuses an offline row would keep it offline for good. So the picker asks for a try at each offline
// machine as its card opens, and again at a pick of one (`ask`); a try that reaches the machine turns its status ready
// in `useMachines`, live, and every try's end is told (`onSettled`).
//
// A try is one call of `Files.folder` on the machine (the root folder): the server reaches the machine through its
// keeper before it places the path, and only a reach that succeeds can answer it. `Files.home` would reach it too, but
// it is read once per object while followed, and a hold lingers past its last reader with the failure it read. The
// call is never cancelled: the keeper's connect goes on for every caller whatever this one does.
import { BACKGROUND_CONTEXT, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { useHeldEach } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStableStrings } from "../shared/stable.ts";

/** The tries: the machines being tried now, and `ask` for one more try at `machine`. */
export type Reaching = {
	readonly trying: ReadonlySet<MachineId>;
	readonly ask: (machine: MachineId) => void;
};

/**
 * The tries at the `offline` machines in `workspace` (see the file's head) while `open`: one at each as it opens, and
 * one at each `ask`; `onSettled` is told each try's end: its machine, and whether it reached it.
 */
export function useReaching(
	workspace: WorkspaceId,
	offlineNow: readonly MachineId[],
	open: boolean,
	onSettled: (machine: MachineId, reached: boolean) => void,
): Reaching {
	// Each machine's asks counted while open, and the count its last try started at (a try per ask, none twice).
	const [asks, setAsks] = useState<ReadonlyMap<MachineId, number>>(NO_ASKS);
	const started = useRef(new Map<MachineId, number>());
	// The tries under way by machine (two at once join the keeper's one connect).
	const [running, setRunning] = useState<ReadonlyMap<MachineId, number>>(NO_ASKS);
	const settled = useRef(onSettled);
	settled.current = onSettled;
	const offline = useStableStrings(offlineNow);
	// Opened: one ask at each offline machine. Closed: the asks forgotten (the tries under way end as they will).
	useEffect(() => {
		if (!open) {
			setAsks(NO_ASKS);
			started.current = new Map();
			return;
		}
		setAsks((was) => {
			const next = new Map(was);
			for (const machine of offline) if (!next.has(machine)) next.set(machine, 1);
			return next.size === was.size ? was : next;
		});
	}, [open, offline]);
	const params = useMemo(
		() => (open ? offline.map((machine) => ({ workspace, machine })) : NO_PARAMS),
		[open, workspace, offline],
	);
	const holds = useHeldEach(Files, params, NO_READ);
	useEffect(() => {
		params.forEach(({ machine }, index) => {
			const hold = holds[index];
			const asked = asks.get(machine) ?? 0;
			if (hold?.kind !== "ready" || asked <= (started.current.get(machine) ?? 0)) return;
			started.current.set(machine, asked);
			setRunning((was) => new Map(was).set(machine, (was.get(machine) ?? 0) + 1));
			hold.held.plain.folder({ path: "/" }, BACKGROUND_CONTEXT).then(
				() => done(machine, true),
				() => done(machine, false),
			);
		});
		function done(machine: MachineId, reached: boolean): void {
			setRunning((was) => {
				const next = new Map(was);
				const left = (was.get(machine) ?? 1) - 1;
				if (left > 0) next.set(machine, left);
				else next.delete(machine);
				return next;
			});
			settled.current(machine, reached);
		}
	}, [params, holds, asks]);
	const ask = useCallback((machine: MachineId) => {
		setAsks((was) => new Map(was).set(machine, (was.get(machine) ?? 0) + 1));
	}, []);
	const trying = useMemo(() => new Set(running.keys()), [running]);
	return { trying, ask };
}

const NO_ASKS: ReadonlyMap<MachineId, number> = new Map();
const NO_PARAMS: readonly { readonly workspace: WorkspaceId; readonly machine: MachineId }[] = [];

/** A try reads nothing of `Files`: its call alone reaches the machine. */
const NO_READ = [] as const;
