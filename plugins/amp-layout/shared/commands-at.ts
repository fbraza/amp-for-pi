// A menu's commands as Pi handles them where its trigger stands: read as the trigger is pressed (`pointerdown`,
// `keydown`), before the menu's own modal scope opens over the page (a walk from inside an open overlay starts there),
// and run as Cmd+K runs a pick (`runCommand`, Pi's one invocation boundary: a `{ page }` answer opens in Cmd+K, a
// failure shows there). The tabs' "+" and the thread tab's ⋯ read them so; the palette's hold runs Pi's menu so.
import { type CommandMenuValue, commandsAt, type HandledCommand, runCommand } from "@earendil-works/pi-roam/v1/web/kit";
import { type RefObject, useCallback, useRef, useState } from "react";

/** The commands handled where `trigger` stands, as `take` read them last (`take` on its press). */
export function useCommandsAtPress<T extends HTMLElement>(): {
	readonly trigger: RefObject<T | null>;
	readonly handled: readonly HandledCommand[];
	readonly take: () => void;
} {
	const trigger = useRef<T>(null);
	const [handled, setHandled] = useState<readonly HandledCommand[]>([]);
	const take = useCallback(() => setHandled(commandsAt(trigger.current)), []);
	return { trigger, handled, take };
}

/** Command `id` run as `handled` has it, as Cmd+K runs a pick; none where it isn't handled there. */
export function handledRun(
	handled: readonly HandledCommand[],
	id: string,
	menu: CommandMenuValue | undefined,
): (() => void) | undefined {
	const found = handled.find((each) => each.command === id);
	return found === undefined ? undefined : () => runCommand(id, () => found.handler.run(undefined), menu);
}
