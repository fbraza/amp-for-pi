// The sessions' pull requests on the server: their store, and `SessionPulls`, which reads titles and states with the
// GitHub CLI on the machine the session worked on, where `gh` is signed in. Whoever asks for a read makes `gh` run on
// that machine, so only on a machine the machine rule lets them use from the session (`checkCommand`): the
// others' pull requests stay due for someone who may, and the caller is answered `refused`, a value, so a Viewer's page
// stops asking rather than failing every minute. A pull request is stored only on one of the session's machines (one of
// its folders is there: `PlaceFoldersOf`, the session's location and its subagents'), so nobody present can point a
// later reader's `gh` at another machine they may use.
import {
	type Admission,
	type AdmitSelf,
	allow,
	arr,
	type Context,
	type Ctx,
	deny,
	EpochMs,
	epochNow,
	eq,
	type FacetHost,
	forbidden,
	int,
	isChordError,
	method,
	obj,
	type PiRoamPrincipal,
	queries,
	query,
	SessionId,
	type Static,
	str,
	type Watchable,
} from "@earendil-works/pi-roam/v1";
import { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { callerOfPrincipal, type ExecutionEnv, givesTo, Things } from "@earendil-works/pi-roam/v1/server";
import { MachineConnections } from "@earendil-works/pi-roam/v1/server/environments";
import { foldersNow, PlaceFoldersOf } from "@earendil-works/pi-roam/v1/server/files";
import { Pull, PullState, SessionPulls } from "../contract.ts";
import { ampLayoutPlugin } from "../plugin.ts";
import { checkCommand, reachedMachine } from "../shared/machine-access-server.ts";
import { messages } from "../shared/messages.ts";
import { dueAt, pullsNamed } from "./pulls.ts";

const Due = obj({ url: str(), machine: MachineId });
const Read = obj({ title: str(), state: PullState });

/** Every session's pull requests. It checks no caller: `SessionPulls` does. */
export const PullStore = ampLayoutPlugin.local("pull-store", {
	version: 1,
	params: {},
	members: {
		pulls: queries(Pull, { ofSession: obj({ session: SessionId }) }),
		add: method(obj({ session: SessionId, urls: arr(str()), machine: MachineId })),
		/** Makes every unmerged one due. */
		expire: method(obj({ session: SessionId })),
		/** The machines the due ones are on. */
		due: method(obj({ session: SessionId }), arr(MachineId)),
		/** Takes the due ones on `machines`, stamped so that no other page's call reads them too. */
		claim: method(obj({ session: SessionId, machines: arr(MachineId) }), arr(Due)),
		store: method(obj({ session: SessionId, url: str(), read: Read })),
		forget: method(obj({ session: SessionId })),
	},
});

const Pulls = ampLayoutPlugin.table("pulls", {
	version: 1,
	columns: {
		session: SessionId,
		url: str(),
		repo: str(),
		number: int(),
		title: str(),
		state: str<PullState>(),
		syncedAt: EpochMs,
		machine: str<MachineId>(),
		addedAt: EpochMs,
	},
	key: ["session", "url"],
	indexes: { by_time: ["session", "addedAt"] },
});

const NEVER = 0 as EpochMs;

export function servePulls(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(PullStore, (_params, self) => {
		const pulls = self.table(Pulls);
		const ofSession = ({ session }: { session: SessionId }) =>
			query(Pulls)
				.where((c) => eq(c.session, session))
				.orderBy((c) => c.addedAt, "desc");
		return {
			pulls: self.queries(
				pulls,
				{ map: ({ session: _session, machine: _machine, addedAt: _addedAt, ...row }) => row },
				{ ofSession },
			),
			add: ({ session, urls, machine }, ctx) =>
				self.tx(async (tx) => {
					for (const url of urls) {
						if ((await tx.get(pulls, { session, url })) !== undefined) continue;
						const [, repo = "", number = ""] = /github\.com\/(.+)\/pull\/(\d+)$/.exec(url) ?? [];
						tx.put(pulls, {
							session,
							url,
							repo,
							number: Number(number),
							title: "",
							state: "open",
							syncedAt: NEVER,
							machine,
							addedAt: epochNow(),
						});
					}
					return null;
				}, ctx),
			expire: ({ session }, ctx) =>
				self.tx(async (tx) => {
					for await (const { url, state } of tx.rows(pulls, ofSession({ session })))
						if (state !== "merged") tx.update(pulls, { session, url }, { syncedAt: NEVER });
					return null;
				}, ctx),
			due: ({ session }, ctx) =>
				self.tx(async (tx) => {
					const now = epochNow();
					const machines = new Set<MachineId>();
					for await (const row of tx.rows(pulls, ofSession({ session })))
						if (dueAt(row) <= now) machines.add(row.machine);
					return [...machines];
				}, ctx),
			claim: ({ session, machines }, ctx) =>
				self.tx(async (tx) => {
					const now = epochNow();
					const due: Static<typeof Due>[] = [];
					for await (const row of tx.rows(pulls, ofSession({ session })))
						if (dueAt(row) <= now && machines.includes(row.machine))
							due.push({ url: row.url, machine: row.machine });
					for (const { url } of due) tx.update(pulls, { session, url }, { syncedAt: now });
					return due;
				}, ctx),
			store: ({ session, url, read }, ctx) =>
				self.tx(async (tx) => {
					if ((await tx.get(pulls, { session, url })) !== undefined) tx.update(pulls, { session, url }, read);
					return null;
				}, ctx),
			forget: ({ session }, ctx) =>
				self.tx(async (tx) => {
					tx.deleteWhere(pulls, (c) => eq(c.session, session));
					return null;
				}, ctx),
		};
	});
	host.serve(
		SessionPulls,
		({ session }, principal, _admitted, self) => {
			const caller = callerOfPrincipal(principal);
			const store = self.get(PullStore, {});
			const things = self.get(Things, {});
			const keep = self.registry(MachineConnections);
			return {
				pulls: self.list("pulls", [[store.pulls.ofSession, { session }]]).value,
				found: async ({ urls, machine, changed }, ctx) => {
					// The addresses are the caller's text: only whole GitHub ones are kept, and later given to `gh`.
					const known = urls.flatMap((url) => pullsNamed(url));
					if (known.length > 0) {
						await checkSessionMachine(session, machine, ctx);
						await store.add({ session, urls: known, machine }, ctx);
					}
					if (changed) await store.expire({ session }, ctx);
					return null;
				},
				refresh: async (_args, ctx) => {
					const usable: MachineId[] = [];
					let refused = false;
					for (const machine of await store.due({ session }, ctx))
						try {
							await checkCommand(things, { workspace: session, machine }, caller, ctx);
							usable.push(machine);
						} catch (error) {
							if (!isChordError(error) || error.code !== "forbidden") throw error;
							refused = true;
						}
					const claimed = usable.length > 0 ? await store.claim({ session, machines: usable }, ctx) : [];
					for (const { url, machine } of claimed) {
						// Out of reach now: asked again when due.
						const on = await reachedMachine(things, keep.value, { workspace: session, machine }, ctx).catch(
							() => undefined,
						);
						const read = on === undefined ? undefined : await readPull(on.env, url, ctx);
						if (read !== undefined) await store.store({ session, url, read }, ctx);
					}
					return { refused };
				},
			};
		},
		{ admit: admitPresent },
	);
}

/**
 * Refuses `machine` unless session `session` works on it: one of the session's folders is there (`PlaceFoldersOf`,
 * read now: the session's location and each subagent's not archived).
 */
async function checkSessionMachine(session: SessionId, machine: MachineId, ctx: Ctx): Promise<void> {
	const folders = await ctx.get(PlaceFoldersOf, { workspace: session, machine });
	try {
		if ((await foldersNow(folders, ctx)).length > 0) return;
	} finally {
		folders.release();
	}
	throw forbidden(`amp layout: session ${session} works on no folder of machine ${machine}`, {
		message: messages.message("notSessionMachine"),
	});
}

/** What GitHub says of `url`; `undefined` where `gh` is missing, signed out or refused: it is asked again when due. */
async function readPull(env: ExecutionEnv, url: string, context: Context): Promise<Static<typeof Read> | undefined> {
	let out = "";
	const ran = await env.exec(
		["gh", "pr", "view", url, "--json", "title,state,isDraft"],
		{
			// In seconds, as `exec` counts.
			timeout: 15,
			env: { GH_PROMPT_DISABLED: "1", NO_COLOR: "1" },
			onOutput: (text, _context, info) => {
				if (info.stream !== "stderr") out += text;
			},
		},
		context,
	);
	return ran.ok && ran.value.exitCode === 0 ? readOf(out) : undefined;
}

const STATES: Readonly<Record<string, PullState>> = { OPEN: "open", MERGED: "merged", CLOSED: "closed" };

/**
 * `gh pr view`'s answer; `undefined` for one that doesn't read as its JSON (another `gh`, a proxy's page, a cut answer):
 * a failure of that pull request alone, asked again when due, never a throw that would stop the others' reads.
 */
function readOf(out: string): Static<typeof Read> | undefined {
	let answer: unknown;
	try {
		answer = JSON.parse(out);
	} catch {
		return undefined;
	}
	if (typeof answer !== "object" || answer === null) return undefined;
	const { title, state, isDraft } = answer as Record<string, unknown>;
	const known = typeof state === "string" && Object.hasOwn(STATES, state) ? STATES[state] : undefined;
	if (typeof title !== "string" || known === undefined) return undefined;
	return { title, state: known === "open" && isDraft === true ? "draft" : known };
}

const NOT_HERE: Admission<never> = deny("amp layout: not present in this session", messages.message("notPresent"));
const PRESENT: Admission<Record<string, never>> = allow({});

/** Anyone present in the session: its own agents, which find the pull requests, and the people who see it. */
export function admitPresent(
	{ session }: { readonly session: SessionId },
	principal: PiRoamPrincipal,
	self: AdmitSelf,
): Watchable<Admission<Record<string, never>>> {
	const answers = givesTo(self, session, callerOfPrincipal(principal));
	return self.derive([answers], ([given]) => (Object.hasOwn(given, session) ? PRESENT : NOT_HERE));
}
