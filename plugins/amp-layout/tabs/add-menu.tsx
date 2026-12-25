// Amp's "+" at the strip's end ("Open Tab", its `data-thread-add-tab`): a ghost button, its menu under it (`min-w-44`;
// `CommandsMenu`). Its rows: the session's side entries offered from a menu, Amp's first (Files, Changes, Terminal;
// `strip.ts`'s `menuRowsOf`), each its icon, its name, a muted "Open" where it is open already (a pick shows its tab:
// the area's `open` shows a view open already where it is) and its command's keys in caps, right-aligned
// (`shared/keycap.tsx`, the keys in effect). Once a terminal is open its row reads New Terminal, no caps, and makes
// another (Pi's New terminal, as the session view handles it where the "+" is, read as the menu opens). Then, after a
// line, the session's things not open, as Pi offers them, and New… where the reader may make a thing in the session.
// Amp's Desktop, Mac and Artifacts rows have nothing in Pi to open: left out.
import { AddIcon, Menu, useKindIcon, useMessages, useRegistry } from "@earendil-works/pi-roam/v1/web";
import type { SessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { CommandMenu, type HandledCommand } from "@earendil-works/pi-roam/v1/web/kit";
import { useMemo } from "react";
import { handledRun } from "../shared/commands-at.ts";
import { CommandsMenu } from "../shared/commands-menu.tsx";
import { PlusIcon } from "../shared/icons.tsx";
import { CommandKeys } from "../shared/keycap.tsx";
import { messages } from "../shared/messages.ts";
import styles from "../styles/tabs.module.css";
import tool from "../styles/tool.module.css";
import { TAB_COMMANDS } from "./commands.ts";
import { NEW_TERMINAL, TERMINALS_PART } from "./entries.ts";
import { type MenuRow, menuRowsOf } from "./strip.ts";
import { useTabNames } from "./tab-names.ts";

/** The "+" over the session's tabs `tabs`. */
export function AddTab({ tabs }: { readonly tabs: SessionTabs }) {
	const { t } = useMessages(messages);
	return (
		<CommandsMenu
			className={`${tool.tool} ${styles.add}`}
			data={{ "data-amp-add-tab": "" }}
			icon={<PlusIcon />}
			label={t("openTab")}
			popupClassName={styles.menu}
			popupData={{ "data-amp-add-menu": "" }}
			tip
		>
			{(handled) => <AddRows handled={handled} tabs={tabs} />}
		</CommandsMenu>
	);
}

/** The menu's rows: built only while it is open. */
function AddRows({ tabs, handled }: { readonly tabs: SessionTabs; readonly handled: readonly HandledCommand[] }) {
	const { t } = useMessages(messages);
	const iconOf = useKindIcon();
	const commandMenu = useRegistry(CommandMenu);
	const rows = useMenuRows(tabs);
	const newTerminal = handledRun(handled, NEW_TERMINAL, commandMenu);
	const { things, make } = tabs;
	const hasThings = things.kind === "failed" || (things.kind === "ready" && things.rows.length > 0);
	return (
		<>
			{rows.map((row) => {
				const terminal = row.part === TERMINALS_PART && row.open;
				const pick =
					terminal && newTerminal !== undefined ? newTerminal : () => tabs.open({ kind: "part", part: row.part });
				return (
					<MenuRowItem
						key={row.part}
						keys={row.tab === undefined || terminal ? undefined : TAB_COMMANDS[row.tab].id}
						onPick={pick}
						open={row.open && !terminal}
						row={row}
						title={terminal && newTerminal !== undefined ? t("newTerminal") : row.title}
					/>
				);
			})}
			{rows.length > 0 && hasThings ? <Menu.Separator /> : null}
			{things.kind === "failed" ? <Menu.Item disabled>{`${t("thingsFailed")} ${things.error}`}</Menu.Item> : null}
			{things.kind === "ready"
				? things.rows.map(({ thing, kind, name }) => {
						const Icon = iconOf(kind);
						return (
							<Menu.Item
								data-amp-add-thing={thing}
								icon={<Icon />}
								key={thing}
								onClick={() => tabs.open({ kind: "thing", thing })}
								title={name}
							>
								{name}
							</Menu.Item>
						);
					})
				: null}
			{make !== undefined && (rows.length > 0 || hasThings) ? <Menu.Separator /> : null}
			{make === undefined ? null : (
				<Menu.Item data-amp-add-new="" icon={<AddIcon />} onClick={make}>
					{t("newThing")}
				</Menu.Item>
			)}
		</>
	);
}

/** The side entries' rows over the registry and what `tabs` offers now. */
function useMenuRows(tabs: SessionTabs): readonly MenuRow[] {
	const names = useTabNames();
	return useMemo(() => menuRowsOf(new Set(tabs.entries.map((entry) => entry.part)), names), [tabs.entries, names]);
}

/** One side entry's row: its icon, its name, "Open" where open, its command's keys. */
function MenuRowItem({
	row,
	title,
	open,
	keys,
	onPick,
}: {
	readonly row: MenuRow;
	readonly title: string;
	readonly open: boolean;
	readonly keys: string | undefined;
	readonly onPick: () => void;
}) {
	const { t } = useMessages(messages);
	const Icon = row.icon;
	return (
		<Menu.Item data-amp-add-item={row.part} data-open={open ? "" : undefined} icon={<Icon />} onClick={onPick}>
			<span className={styles.rowTitle}>{title}</span>
			{open ? (
				<span className={styles.rowOpen} data-amp-add-open="">
					{t("tabIsOpen")}
				</span>
			) : null}
			{keys === undefined ? null : (
				<span className={styles.rowKeys}>
					<CommandKeys command={keys} />
				</span>
			)}
		</Menu.Item>
	);
}
