// The session list's Archived group: its rows and what the person may do with them. An archived session can't be opened
// or read (Pi refuses every reader until it is restored), so all it allows is its parent workspace's: Restore
// (`archiveWorkspace` with `archived: false`) and Delete (`removeWorkspace`), both through the Move of the live
// workspace right above it, as Pi's own Archive does. Where that workspace gives no Move the row is plain text, with no
// buttons and no menu.
//
// A row: a press on its line restores the session and opens it; under the pointer or the focus, in its time's place,
// Amp's toolbar buttons with their tips, Restore (`archive-restore`) and Delete (`trash-2`), which asks first, in place
// (`ConfirmPopover`): a removal can't be undone. A right click opens its menu: Restore, then what only a live session
// can be given, each restoring it first: Restore and pin (out of a snooze, then pinned: `filing.ts`'s
// marks, the person's own), Restore and rename… (the name asked first, `RowSheet`; restored only once one is typed),
// Restore and move… (Pi's own `MoveDialog` once restored: a move of an archived workspace is refused), and apart
// Delete… (Pi's `ConfirmSheet`: the menu has closed, there is no button to ask beside). Whatever takes the row away
// hands the focus on to the next archived row (else the one before), as the live rows do.
//
// The questions that outlive the row (the rename's sheet, the move's dialog, the menu's delete) are drawn by
// `ArchivedAsks`, which the list draws outside the group's fold, from a page slot the row sets.
import { Button, Tooltip } from "@earendil-works/elanor-react";
import { type ArchivedRow, type Context, MyMarks, Workspace, withTicks } from "@earendil-works/pi-roam/v1";
import {
	ConfirmPopover,
	ConfirmSheet,
	ContextMenu,
	ErrorLine,
	MoveDialog,
	RowSheet,
	useAction,
	useHeld,
	useHost,
	useLinks,
	useMessages,
	usePageSlot,
	usePopup,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ComponentType, type RefObject, useRef } from "react";
import { ArchiveIcon, ArchiveRestoreIcon, FolderInputIcon, PencilIcon, PinIcon, TrashIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import { Tip } from "../shared/tip.tsx";
import { ampLayoutWeb } from "../shared/web-plugin.ts";
import styles from "../styles/archived.module.css";
import tool from "../styles/tool.module.css";
import { giveBack, pin, type SetMark } from "./filing.ts";

const NO_READ = [] as const;

/** A question about an archived session that outlives its row: drawn by `ArchivedAsks`. */
type Asked = { readonly kind: "rename" | "move" | "delete"; readonly row: ArchivedRow };

const Asking = ampLayoutWeb.pageSlot<Asked | null>("archived-asked", { initial: null });

const useWords = () => useMessages(messages);

/** The archived sessions' rows, newest archived first. */
export function ArchivedRows({ rows }: { readonly rows: readonly ArchivedRow[] }) {
	const hold = useHeld(MyMarks, {}, NO_READ);
	const marks = hold.kind === "ready" ? hold.held : undefined;
	const set: SetMark | undefined = marks === undefined ? undefined : (args, ctx) => marks.plain.set(args, ctx);
	return (
		<ul className={styles.list}>
			{rows.map((row) => (
				<ArchivedSession key={row.workspace} marks={set} row={row} />
			))}
		</ul>
	);
}

/** What a row's menu offers: an item a press. */
type Item = {
	readonly id: string;
	readonly title: string;
	readonly icon: ComponentType;
	readonly run: () => void;
	readonly disabled?: boolean;
	readonly danger?: boolean;
};

/** An archived session's row (see the file's head); `marks` the person's own, while held. */
function ArchivedSession({ row, marks }: { readonly row: ArchivedRow; readonly marks: SetMark | undefined }) {
	const { t } = useWords();
	const links = useLinks();
	const parent = useWorkspace(row.parent, NO_READ);
	const held = parent.kind === "ready" ? parent.held : undefined;
	const action = useAction(held);
	const [, ask] = usePageSlot(Asking);
	const popup = usePopup();
	const item = useRef<HTMLLIElement>(null);
	const move = held?.can.move;
	const name = <span className={styles.name}>{row.name}</span>;
	const time = <TimeAgo at={row.archivedAt} className={styles.time} />;
	if (move === undefined)
		return (
			<li data-amp-archived={row.workspace} ref={item}>
				<span className={styles.plain}>
					{name}
					{time}
				</span>
			</li>
		);
	const { workspace } = row;
	const restore = (ctx: Context) => move.archiveWorkspace({ workspace, archived: false }, ctx);
	const run = (work: (ctx: Context) => Promise<unknown>) => void action.run(handingFocusOn(item, work));
	const busy = action.pending;
	const items: readonly Item[] = [
		{ id: "restore", title: t("archivedRestore"), icon: ArchiveRestoreIcon, run: () => run(restore) },
		{
			id: "pin",
			title: t("archivedPin"),
			icon: PinIcon,
			disabled: marks === undefined,
			run: () =>
				run(async (ctx) => {
					if (marks === undefined) return;
					await restore(ctx);
					// Out of a snooze first: a snoozed session stands in its place's group, not in Pinned.
					await giveBack(marks, workspace, Date.now(), ctx);
					await pin(marks, workspace, true, ctx);
				}),
		},
		{ id: "rename", title: t("archivedRename"), icon: PencilIcon, run: () => ask({ kind: "rename", row }) },
		{
			id: "move",
			title: t("archivedMove"),
			icon: FolderInputIcon,
			run: () =>
				run(async (ctx) => {
					await restore(ctx);
					ask({ kind: "move", row });
				}),
		},
	];
	const end: readonly Item[] = [
		{
			id: "delete",
			title: t("archivedDelete"),
			icon: TrashIcon,
			danger: true,
			run: () => ask({ kind: "delete", row }),
		},
	];
	return (
		<li data-amp-archived={row.workspace} ref={item}>
			<ContextMenu.Root popup={popup}>
				<ContextMenu.Trigger render={<div className={styles.line} data-amp-archived-line="" />}>
					<Button
						aria-label={t("restore", row.name)}
						className={styles.open}
						data-amp-archived-open=""
						hierarchy="tertiary"
						onClick={() =>
							run(async (ctx) => {
								await restore(ctx);
								links.open({ kind: "workspace", workspace });
							})
						}
						pending={busy}
					>
						{name}
						{time}
					</Button>
					<span className={styles.actions}>
						<Tip
							label={t("restoreTip")}
							side="top"
							trigger={
								<button
									aria-label={t("restoreNow", row.name)}
									className={tool.tool}
									data-amp-archived-restore=""
									disabled={busy}
									onClick={() => run(restore)}
									type="button"
								/>
							}
						>
							<ArchiveRestoreIcon />
						</Tip>
						<DeleteButton
							busy={busy}
							name={row.name}
							remove={(ctx) =>
								handingFocusOn(item, (each) => move.removeWorkspace({ workspace }, each), true)(ctx)
							}
						/>
					</span>
				</ContextMenu.Trigger>
				<ContextMenu.Portal>
					<ContextMenu.Positioner>
						<ContextMenu.Popup data-amp-archived-menu={row.workspace}>
							{items.map((each) => (
								<MenuItem busy={busy} item={each} key={each.id} />
							))}
							<ContextMenu.Separator />
							{end.map((each) => (
								<MenuItem busy={busy} item={each} key={each.id} />
							))}
						</ContextMenu.Popup>
					</ContextMenu.Positioner>
				</ContextMenu.Portal>
			</ContextMenu.Root>
			<ErrorLine text={action.error} />
		</li>
	);
}

function MenuItem({ item, busy }: { readonly item: Item; readonly busy: boolean }) {
	const { icon: Icon } = item;
	return (
		<ContextMenu.Item
			className={item.danger === true ? styles.danger : undefined}
			closeOnClick
			data-amp-archived-item={item.id}
			disabled={busy || item.disabled === true}
			icon={<Icon />}
			onClick={item.run}
		>
			{item.title}
		</ContextMenu.Item>
	);
}

/**
 * Delete beside Restore: Amp's `trash-2`, its tip above, asking in place first. The tip's trigger is the question's
 * (`Tip` takes a plain trigger alone), so a return of the focus from the question leaves the tip closed.
 */
function DeleteButton({
	name,
	busy,
	remove,
}: {
	readonly name: string;
	readonly busy: boolean;
	readonly remove: (ctx: Context) => Promise<unknown>;
}) {
	const { t } = useWords();
	return (
		<Tooltip.Root>
			<ConfirmPopover
				act={t("deleteAct")}
				data={{ "data-amp-archived-confirm": "" }}
				onConfirm={async (ctx) => {
					await remove(ctx);
				}}
				text={t("deleteText")}
				title={t("deleteTitle", name)}
				trigger={
					<Tooltip.Trigger
						render={
							<button
								aria-label={t("deleteNow", name)}
								className={`${tool.tool} ${styles.delete}`}
								data-amp-archived-delete=""
								disabled={busy}
								type="button"
							/>
						}
					>
						<TrashIcon />
					</Tooltip.Trigger>
				}
			/>
			<Tooltip.Portal>
				<Tooltip.Positioner side="top">
					<Tooltip.Popup data-amp-tip="">{t("deleteTip")}</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}

/**
 * `work`, which takes the row away, handing the focus on to the next archived row's line (else the one before) when it
 * was in the row, or `always` (the question asked beside it has it, and gives it back to nothing once the row is gone).
 */
function handingFocusOn(
	item: RefObject<HTMLLIElement | null>,
	work: (ctx: Context) => Promise<unknown>,
	always = false,
): (ctx: Context) => Promise<void> {
	return async (ctx) => {
		const row = item.current;
		const focused = always || row?.contains(document.activeElement) === true;
		const lines = [...(row?.parentElement?.querySelectorAll<HTMLElement>("[data-amp-archived-open]") ?? [])];
		const own = row?.querySelector<HTMLElement>("[data-amp-archived-open]") ?? null;
		const at = own === null ? -1 : lines.indexOf(own);
		const next = at === -1 ? undefined : (lines[at + 1] ?? lines[at - 1]);
		await work(ctx);
		if (
			focused &&
			next?.isConnected &&
			(always || document.activeElement === document.body || row?.contains(document.activeElement))
		)
			next.focus();
	};
}

/** The questions about an archived session that outlive its row (see the file's head), one at a time. */
export function ArchivedAsks() {
	const [asked, ask] = usePageSlot(Asking);
	if (asked === null) return null;
	const close = () => ask(null);
	const key = `${asked.kind} ${asked.row.workspace}`;
	const { row } = asked;
	switch (asked.kind) {
		case "move":
			return (
				<MoveDialog
					key={key}
					kind={row.kind}
					moving="workspace"
					onClose={close}
					parent={row.parent}
					workspace={row.workspace}
				/>
			);
		case "delete":
			return <DeleteAsk key={key} onClose={close} row={row} />;
		case "rename":
			return <RenameAsk key={key} onClose={close} row={row} />;
	}
}

/** The menu's Delete…: Pi's confirm, its act removing the session through its parent's Move. */
function DeleteAsk({ row, onClose }: { readonly row: ArchivedRow; readonly onClose: () => void }) {
	const { t } = useWords();
	const parent = useWorkspace(row.parent, NO_READ);
	const move = parent.kind === "ready" ? parent.held.can.move : undefined;
	if (move === undefined) return null;
	return (
		<ConfirmSheet
			act={t("deleteAct")}
			data={{ "data-amp-archived-confirm": row.workspace }}
			onClose={onClose}
			onConfirm={(ctx) => move.removeWorkspace({ workspace: row.workspace }, ctx)}
			text={t("deleteText")}
			title={t("deleteTitle", row.name)}
		/>
	);
}

/**
 * The menu's Restore and rename…: the name asked in a sheet first; once one is typed, the session restored through its
 * parent's Move, then renamed as itself (Rename there: an archived workspace's name can't be set).
 */
function RenameAsk({ row, onClose }: { readonly row: ArchivedRow; readonly onClose: () => void }) {
	const { t } = useWords();
	const host = useHost();
	const parent = useWorkspace(row.parent, NO_READ);
	const move = parent.kind === "ready" ? parent.held.can.move : undefined;
	if (move === undefined) return null;
	return (
		<RowSheet
			data={{ "data-amp-archived-rename": row.workspace }}
			Icon={ArchiveIcon}
			line={t("renameArchived")}
			onClose={onClose}
			onRename={async (name, ctx) => {
				await move.archiveWorkspace({ workspace: row.workspace, archived: false }, ctx);
				const session = await host.get(Workspace, { workspace: row.workspace }, ctx);
				try {
					const rename = withTicks(session, "rename");
					if (rename === undefined) throw new Error(t("noRename"));
					await rename.setName({ name }, ctx);
				} finally {
					session.release();
				}
			}}
			rename="only"
			title={row.name}
		>
			{() => null}
		</RowSheet>
	);
}
