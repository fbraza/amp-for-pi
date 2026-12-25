// `git` as the tests' and the pictures' author runs it: quiet, its identity given, its output returned.

import { execFileSync } from "node:child_process";

/** `git <args>` in `cwd`, its output. */
export function git(cwd: string, ...args: string[]): string {
	return execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], {
		cwd,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	});
}
