// A command as Pi handles it where a menu opened, run as Cmd+K runs a pick (`runCommand`, Pi's one invocation boundary:
// a `{ page }` answer opens in Cmd+K, a failure shows there). The tabs' menus (`commands-menu.tsx`, which reads the
// handled commands as it opens) and the palette's hold run commands so.
import { type CommandMenuValue, type HandledCommand, runCommand } from "@earendil-works/pi-roam/v1/web/kit";

/** Command `id` run as `handled` has it, as Cmd+K runs a pick; none where it isn't handled there. */
export function handledRun(
	handled: readonly HandledCommand[],
	id: string,
	menu: CommandMenuValue | undefined,
): (() => void) | undefined {
	const found = handled.find((each) => each.command === id);
	return found === undefined ? undefined : () => runCommand(id, () => found.handler.run(undefined), menu);
}
