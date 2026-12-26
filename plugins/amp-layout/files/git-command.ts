// Git on a machine for the Files view's status (`repo-status.ts`), run as Pi's own git plugin runs it for reviews
// (`plugins/git/git-run.ts`, which Pi Roam keeps private): the program itself through the machine's `ExecutionEnv` (no
// shell), in a repository whose configuration is untrusted. No optional locks (the agent's own git never waits on a
// reader), no prompts, no pager, no system configuration, no fsmonitor, filters turned off where the configuration
// names any, so reading a status runs no program of the repository's choosing. Stdout is kept to a bound: past it the
// command is stopped, its output answered cut. One `Git` per read, as Pi's `git-run.ts` keeps one per review: the
// configuration's filter drivers are read once, at its first command, for every command of the read.

import { type Context, invalid, withCancel } from "@earendil-works/pi-roam/v1";
import type { ExecutionEnv } from "@earendil-works/pi-roam/v1/server";

/** What a git command answered: its exit code, its stdout (cut at the bound: `cut`), its stderr's start. */
export type GitOutput = {
	readonly exitCode: number;
	readonly stdout: string;
	readonly stderr: string;
	readonly cut: boolean;
};

/** How long one command may run, in seconds (the unit of `exec`'s `timeout`): Pi's reviews' bound. */
const GIT_TIMEOUT_SECONDS = 15;

/** The stderr a failure's words keep. */
const STDERR_MAX = 4 * 1024;

/** Nothing waits on a person, nothing reads the system's configuration (Pi's `GIT_ENV`). */
const GIT_ENV: Record<string, string> = {
	GIT_OPTIONAL_LOCKS: "0",
	GIT_NO_LAZY_FETCH: "1",
	GIT_TERMINAL_PROMPT: "0",
	GIT_CONFIG_NOSYSTEM: "1",
	GIT_PAGER: "cat",
	LC_ALL: "C",
};

/** The options every command runs with (Pi's `HARDENED`, those a status needs). */
const HARDENED = [
	"--no-optional-locks",
	"--literal-pathspecs",
	"-c",
	"core.fsmonitor=false",
	"-c",
	"core.quotepath=off",
	"-c",
	"core.pager=cat",
	"-c",
	"color.ui=false",
];

/** Git on one machine for one read: each command hardened, the filter drivers turned off as read at the first. */
export type Git = {
	/** Runs `git <args>` in folder `cwd`, its stdout kept to `limit` characters. */
	run(cwd: string, args: readonly string[], limit: number): Promise<GitOutput>;
};

/** Git on `env` for one read in `context` (see the file's head). */
export function gitOn(env: ExecutionEnv, context: Context): Git {
	let filters: Promise<string[]> | undefined;
	return {
		run: async (cwd, args, limit) => {
			filters ??= filterOverrides(env, cwd, context);
			return capture(env, cwd, ["git", ...HARDENED, ...(await filters), ...args], limit, context);
		},
	};
}

/**
 * The overrides that turn off every filter driver the configuration names: a clean or process filter runs on a
 * stat-dirty file during status.
 */
async function filterOverrides(env: ExecutionEnv, cwd: string, context: Context): Promise<string[]> {
	const out = await capture(
		env,
		cwd,
		["git", ...HARDENED, "config", "--name-only", "--get-regexp", "^filter\\."],
		64 * 1024,
		context,
	);
	const drivers = new Set<string>();
	for (const line of out.stdout.split("\n")) {
		const name = /^filter\.(.+)\.[^.]+$/.exec(line.trim())?.[1];
		if (name !== undefined) drivers.add(name);
	}
	return [...drivers].flatMap((name) => [
		"-c",
		`filter.${name}.clean=`,
		"-c",
		`filter.${name}.smudge=`,
		"-c",
		`filter.${name}.process=`,
		"-c",
		`filter.${name}.required=false`,
	]);
}

async function capture(
	env: ExecutionEnv,
	cwd: string,
	argv: readonly string[],
	limit: number,
	context: Context,
): Promise<GitOutput> {
	const run = withCancel(context);
	let stdout = "";
	let stderr = "";
	let cut = false;
	const result = await env.exec(
		argv,
		{
			cwd,
			timeout: GIT_TIMEOUT_SECONDS,
			env: GIT_ENV,
			onOutput: (text, _context, info) => {
				if (info.stream === "stderr") {
					if (stderr.length < STDERR_MAX) stderr += text;
					return;
				}
				if (cut) return;
				stdout += text;
				if (stdout.length > limit) {
					stdout = stdout.slice(0, limit);
					cut = true;
					run.cancel(new Error("git: output bound reached"));
				}
			},
		},
		run.context,
	);
	if (result.ok) return { exitCode: result.value.exitCode, stdout, stderr: stderr.slice(0, STDERR_MAX), cut };
	if (cut) return { exitCode: 0, stdout, stderr: "", cut };
	context.abortSignal?.throwIfAborted();
	const words =
		result.error.code === "timeout"
			? "it took too long"
			: result.error.code === "spawn_error"
				? "git is not installed on this machine"
				: result.error.message;
	throw invalid("args", `git: ${words}`);
}
