// The home page's words that are arithmetic: the part of the day the greeting names, a person's first name, how long a
// run has gone ("4m 06s"), what a run does now, and the summary under the greeting. Pure: `test/words.test.ts`.

/** The part of the day the greeting names at hour `hour` (0 to 23, the device's). */
export function partOfDay(hour: number): "morning" | "afternoon" | "evening" {
	if (hour >= 5 && hour < 12) return "morning";
	return hour >= 12 && hour < 18 ? "afternoon" : "evening";
}

/** The first word of a person's name: "Moe" of "Moe Szyslak"; `""` for none. */
export function firstName(name: string): string {
	return name.trim().split(/\s+/u)[0] ?? "";
}

/** A run's time in its parts: minutes and seconds under an hour, else hours and minutes; never below zero. */
export type Elapsed =
	| { readonly unit: "seconds"; readonly minutes: number; readonly seconds: string }
	| { readonly unit: "minutes"; readonly hours: number; readonly minutes: string };

/** How long it is from `since` to `now` (epoch ms), as a timer counts: "4m 06s", "1h 02m" (see `Elapsed`). */
export function elapsed(since: number, now: number): Elapsed {
	const total = Math.max(0, Math.floor((now - since) / 1000));
	const pad = (value: number) => String(value).padStart(2, "0");
	if (total < 3600) return { unit: "seconds", minutes: Math.floor(total / 60), seconds: pad(total % 60) };
	return { unit: "minutes", hours: Math.floor(total / 3600), minutes: pad(Math.floor((total % 3600) / 60)) };
}

/** What a busy conversation does now (the sessions plugin's `Step`). */
export type Step =
	| { readonly kind: "thinking" }
	| { readonly kind: "tools"; readonly names: readonly string[] }
	| { readonly kind: "compacting" }
	| { readonly kind: "working" };

/** A step as the row says it, by the message keys: thinking, running its tools (each once), compacting, working. */
export function stepWords(
	step: Step,
	words: {
		readonly thinking: string;
		readonly compacting: string;
		readonly working: string;
		readonly running: (tools: string) => string;
	},
): string {
	switch (step.kind) {
		case "thinking":
			return words.thinking;
		case "compacting":
			return words.compacting;
		case "tools":
			return step.names.length === 0 ? words.working : words.running([...new Set(step.names)].join(", "));
		default:
			return words.working;
	}
}

/** The summary's sentences: what waits for the person, then what works (none of it when nothing works). */
export function summaryOf(
	waiting: number,
	working: number,
	words: {
		readonly waitNone: string;
		readonly waitCount: (count: number) => string;
		readonly workCount: (count: number) => string;
	},
): string {
	const wait = waiting === 0 ? words.waitNone : words.waitCount(waiting);
	return working === 0 ? wait : `${wait} ${words.workCount(working)}`;
}
