// The start screen's two pickers' shared parts, Amp's "Choose Where to Run…" and "Choose a Directory on …": the trigger
// in the composer's footer, in the model picker's ghost look (`PickerTrigger`: an icon, the words, a quiet word after
// a dot), and its card (`StartPalette`): the search field with the command's key cap at its end, then the rows by
// group under their titles, a group with no rows saying so when it has words for it. The list is Elanor's searchable
// list drawn inline in a popover (as the model picker's Other Models), so the highlight, the arrows and Enter are
// Elanor's; what is typed is the picker's own (it filters, and may list what a search found), the field taking only
// what the person types, never a picked row's words. A pick is handed to `onPick`; the picker closes the card.
import { SearchableDropdown } from "@earendil-works/elanor-react";
import { Popover, type Popup } from "@earendil-works/pi-roam/v1/web";
import type { ComponentType, ReactElement, ReactNode, Ref } from "react";
import { CommandKeys } from "../shared/keycap.tsx";
import styles from "../styles/start.module.css";

/** A picker's handle: what its command opens. */
export type PickerHandle = { readonly open: () => void };

/** A row: its key, its words (what a screen reader says of it), whether it can't be picked. */
export type PaletteItem = { readonly key: string; readonly label: string; readonly disabled?: boolean };

/** A group of rows under its title; `empty`: what it says without rows (none: the group is left out then). */
export type PaletteGroup<T> = {
	readonly key: string;
	readonly title: string;
	readonly items: readonly T[];
	readonly empty?: string | undefined;
};

/** What the field reports as typed: the person's typing, a paste, a clear; never a pick's words. */
const TYPED = new Set(["input-change", "input-clear", "input-paste"]);

/** The trigger (see the file's head): `icon`, `name`, then `quiet` after a dot. */
export function PickerTrigger({
	icon,
	name,
	quiet,
	label,
	picker,
	ref,
	...props
}: {
	readonly icon: ReactNode;
	readonly name: string;
	readonly quiet?: string | undefined;
	readonly label: string;
	readonly picker: "machine" | "folder";
	readonly ref?: Ref<HTMLButtonElement>;
	readonly disabled?: boolean;
}) {
	return (
		<button
			{...props}
			aria-label={label}
			className={styles.pill}
			data-amp-start-picker={picker}
			ref={ref}
			title={label}
			type="button"
		>
			<span className={styles.pillIcon}>{icon}</span>
			<span className={styles.pillName}>{name}</span>
			{quiet === undefined ? null : (
				<>
					<span aria-hidden="true" className={styles.dot}>
						·
					</span>
					<span className={styles.pillQuiet}>{quiet}</span>
				</>
			)}
		</button>
	);
}

/** The trigger and its card (see the file's head). */
export function StartPalette<T extends PaletteItem>({
	popup,
	trigger,
	picker,
	placeholder,
	command,
	query,
	onQuery,
	groups,
	notice,
	Row,
	onPick,
}: {
	readonly popup: Popup;
	readonly trigger: ReactElement;
	readonly picker: "machine" | "folder";
	readonly placeholder: string;
	/** The command whose keys show at the field's end. */
	readonly command: string;
	readonly query: string;
	readonly onQuery: (query: string) => void;
	readonly groups: readonly PaletteGroup<T>[];
	/** What stands between the field and the rows (a refusal, a failure). */
	readonly notice?: ReactNode;
	readonly Row: ComponentType<{ readonly item: T }>;
	readonly onPick: (item: T) => void;
}) {
	const shown = groups.filter((group) => group.items.length > 0 || group.empty !== undefined);
	const items = shown.flatMap((group) => group.items);
	return (
		<Popover.Root popup={popup}>
			<Popover.Trigger render={trigger} />
			<Popover.Portal>
				<Popover.Positioner align="start" collisionPadding={8} side="bottom" sideOffset={6}>
					<Popover.Popup
						aria-label={placeholder}
						className={`${styles.card} ${styles.card}`}
						data-amp-start-card={picker}
					>
						<SearchableDropdown.Root<T>
							autoHighlight
							filteredItems={items}
							inline
							inputValue={query}
							isItemEqualToValue={sameItem}
							items={items}
							itemToStringLabel={labelOf}
							onInputValueChange={(value, details) => {
								if (TYPED.has(details.reason)) onQuery(value);
							}}
							onValueChange={(next: T | null) => {
								if (next !== null) onPick(next);
							}}
							open
							value={null}
						>
							<div className={styles.searchRow}>
								<SearchableDropdown.InputGroup className={styles.searchGroup}>
									<SearchableDropdown.Input
										aria-label={placeholder}
										className={styles.searchInput}
										data-amp-start-search={picker}
										placeholder={placeholder}
									/>
								</SearchableDropdown.InputGroup>
								<span className={styles.searchKeys}>
									<CommandKeys command={command} />
								</span>
							</div>
							{notice}
							<SearchableDropdown.List className={styles.list}>
								{shown.map((group) => (
									<SearchableDropdown.Group data-amp-start-group={group.key} key={group.key}>
										<SearchableDropdown.GroupLabel className={styles.groupLabel}>
											{group.title}
										</SearchableDropdown.GroupLabel>
										{group.items.map((item) => (
											<SearchableDropdown.Item
												className={styles.item}
												data-amp-start-row={item.key}
												disabled={item.disabled}
												key={item.key}
												value={item}
											>
												<Row item={item} />
											</SearchableDropdown.Item>
										))}
										{group.items.length === 0 ? (
											<div className={styles.emptyRow} data-amp-start-empty={group.key}>
												{group.empty}
											</div>
										) : null}
									</SearchableDropdown.Group>
								))}
							</SearchableDropdown.List>
						</SearchableDropdown.Root>
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

/** Two rows are one by their keys. */
function sameItem(a: PaletteItem, b: PaletteItem): boolean {
	return a.key === b.key;
}

/** A row's words. */
function labelOf(item: PaletteItem): string {
	return item.label;
}
