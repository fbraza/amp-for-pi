// A menu over the commands Pi handles where it opens: its trigger, a ghost button (`tool.module.css`), and its popup
// under it, which draws its items from those commands (`children`). They are read as the menu opens (Pi's `Menu`
// root's `onOpenChange(true)`, through its `usePopup` state: a press of any kind, a pointer's, a key's or an assistive
// technology's click), before the menu's own modal scope stands over the page (a walk from inside an open overlay
// starts there): from `at` (the card the menu acts on) where given, else from the trigger. The tabs' "+" and the
// session tab's ⋯ are drawn so; an item runs a command as Cmd+K does (`handledRun`, `handled-run.ts`).
import { Menu, type Popup, usePopup } from "@earendil-works/pi-roam/v1/web";
import { commandsAt, type HandledCommand } from "@earendil-works/pi-roam/v1/web/kit";
import { type ReactNode, type RefObject, useMemo, useRef, useState } from "react";
import { Tip } from "./tip.tsx";

/** The data attributes of a part (`data-amp-…`), by which tests, pictures and styles find it. */
type DataAttributes = Readonly<Record<`data-${string}`, string>>;

/** The menu (see the file's head). */
export function CommandsMenu({
	label,
	tip,
	className,
	data,
	icon,
	at,
	popupClassName,
	popupData,
	children,
}: {
	/** The trigger's name, and its tip's below it where `tip` is set. */
	readonly label: string;
	readonly tip?: boolean;
	readonly className: string;
	readonly data: DataAttributes;
	readonly icon: ReactNode;
	/** Where the commands are read; left out, the trigger. */
	readonly at?: RefObject<Element | null>;
	readonly popupClassName: string;
	readonly popupData: DataAttributes;
	/** The items, from the commands handled where the menu opened: drawn only while it is open. */
	readonly children: (handled: readonly HandledCommand[]) => ReactNode;
}) {
	const trigger = useRef<HTMLButtonElement>(null);
	const [handled, setHandled] = useState<readonly HandledCommand[]>([]);
	const popup = usePopup();
	const reading = useMemo(
		(): Popup => ({
			...popup,
			onOpenChange: (open) => {
				if (open) setHandled(commandsAt((at ?? trigger).current));
				popup.onOpenChange(open);
			},
		}),
		[popup, at],
	);
	const render = <button aria-label={label} className={className} ref={trigger} type="button" {...data} />;
	return (
		<Menu.Root popup={reading}>
			{/* With a tip, the tip's trigger holds the icon and hands it on: the menu's trigger takes no children of its own. */}
			{tip === true ? (
				<Tip label={label} side="bottom" trigger={<Menu.Trigger render={render} />}>
					{icon}
				</Tip>
			) : (
				<Menu.Trigger render={render}>{icon}</Menu.Trigger>
			)}
			<Menu.Portal>
				<Menu.Positioner align="start" sideOffset={4}>
					<Menu.Popup className={popupClassName} {...popupData}>
						{children(handled)}
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}
