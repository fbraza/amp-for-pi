// Amp's model picker in place of Pi's (`ModelPicker`, `/v1/web/providers`), wherever a model is chosen: in a composer's
// footer (`ghost`) one trigger, the model's maker, its name and its thinking level ("DeepSeek V4.1 Flash 1214 · max"),
// opening Amp's card above it (`model-card.tsx`); in a form (`field`) the same in a field's look; in Settings (`rows`)
// Pi's two rows, Model opening the card (on a phone the plain list, searched, in a sheet) and Thinking a short list. Pi
// offers no built-in to fall back on, so all three are this plugin's, keeping the token's contract: read only without
// `onChange` (nothing for a read-only ghost with no models), a skeleton while the models load, "No model" first with
// `onNone`, "Add a model provider" in an empty card with `addProvidersAt`, the focus to `returnFocus` after a pick,
// Escape or a press on the trigger (the pick said from the trigger), `ref.open()` as a press opens it, the level shown
// while the model reasons or is no longer offered, a new choice at `medium`, and the model in use picked again written
// never. The words are Pi's own where Pi has them (the providers plugin's messages).

import { announce, Dropdown, Skeleton, Text } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type ModelChoice, THINKING_LEVELS } from "@earendil-works/pi-roam/v1/harness";
import { ModelProvider, type ProviderRows, messages as providerMessages } from "@earendil-works/pi-roam/v1/providers";
import {
	AddThing,
	Popover,
	RowSheet,
	SmartToyIcon,
	useMessages,
	useNarrowViewport,
	usePopup,
	ValueRow,
	WarningIcon,
} from "@earendil-works/pi-roam/v1/web";
import type { ModelPickerHandle, ModelPickerProps, ModelPickerVariant } from "@earendil-works/pi-roam/v1/web/providers";
import { type ReactNode, type Ref, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDownIcon } from "../shared/icons.tsx";
import styles from "../styles/model-picker.module.css";
import { Mark, ModelCard, ModelSearch, type ThinkingLevel } from "./model-card.tsx";
import { preview } from "./preview.ts";
import { type ListedModel, labelOf, listedOf } from "./short-list.ts";

/** The level a model picked starts with while nothing was chosen. */
const FIRST_LEVEL: ThinkingLevel = "medium";

/** The picker (see the file's head): the component behind `ModelPicker`'s token. */
export function AmpModelPicker(props: ModelPickerProps) {
	// The pictures' models in place of the test Pi's (`preview.ts`); nowhere else.
	const shown = preview();
	if (shown?.rows === undefined || props.models === undefined) return <Picker {...props} />;
	return <Picker {...props} models={shown.rows} value={shown.value ?? props.value} />;
}

function Picker({
	models,
	value,
	onChange,
	onNone,
	returnFocus,
	variant = "field",
	addProvidersAt,
	ref,
}: ModelPickerProps) {
	const p = useMessages(providerMessages).t;
	if (models === undefined)
		return variant === "rows" ? (
			<ValueRow label={p("model")} value={<Skeleton>{p("modelSkeleton")}</Skeleton>} />
		) : (
			<Group state="loading" variant={variant}>
				<Trigger inert loading variant={variant}>
					<Skeleton>{p("modelSkeleton")}</Skeleton>
				</Trigger>
			</Group>
		);
	const offered = models.some((row) => row.models.length !== 0);
	// Nothing to show and nothing to change: a toolbar draws nothing (its composer says why above its field).
	if (!offered && value === null && onChange === undefined)
		return variant === "ghost" ? null : <Text data-providers-picker="none">{p("noProviders")}</Text>;
	const chosen = value === null ? undefined : listedOf(models, value);
	if (variant === "rows")
		return <Rows chosen={chosen} models={models} onChange={onChange} onNone={onNone} value={value} />;
	if (onChange === undefined)
		return (
			<Group state="read" variant={variant}>
				<span
					className={variant === "ghost" ? `${styles.read} ${styles.ghost}` : styles.read}
					data-providers-picker="read"
				>
					<Choice chosen={chosen} value={value} variant={variant} />
				</span>
			</Group>
		);
	return (
		<Group state="pick" variant={variant}>
			<PickModel
				addProvidersAt={addProvidersAt}
				chosen={chosen}
				handle={ref}
				models={models}
				onChange={onChange}
				onNone={onNone}
				returnFocus={returnFocus}
				value={value}
				variant={variant}
			/>
		</Group>
	);
}

/**
 * The picker's parts in a form: a group (a `fieldset`) named "Model", which a caller captions and never makes a field's
 * one control; in a toolbar the trigger alone, the toolbar laying out its parts. Each part carries its state
 * (`data-providers-picker`), as Pi's do.
 */
function Group({
	state,
	variant,
	children,
}: {
	readonly state: "loading" | "read" | "pick";
	readonly variant: ModelPickerVariant;
	readonly children: ReactNode;
}) {
	const p = useMessages(providerMessages).t;
	if (variant === "ghost") return children;
	return (
		<fieldset
			aria-busy={state === "loading" ? true : undefined}
			aria-label={p("model")}
			className={styles.group}
			data-providers-picker={state}
		>
			{children}
		</fieldset>
	);
}

/**
 * The choice as the trigger and a read-only picker show it: the maker's mark, the name, and " · level" while the model
 * reasons or is no longer offered; "Choose a model" (or "No model chosen" read only) for none. A model no longer
 * offered shows its id: plainly in a toolbar (its composer says why above its field), marked "Not available here"
 * elsewhere. In Settings' rows the model provider follows the name, as Pi's rows show it, and the level has a row of its own.
 */
function Choice({
	value,
	chosen,
	variant,
	none,
}: {
	readonly value: ModelChoice | null;
	readonly chosen: ListedModel | undefined;
	readonly variant: ModelPickerVariant;
	readonly none?: string;
}) {
	const p = useMessages(providerMessages).t;
	if (value === null) return <span className={styles.name}>{none ?? p("noModel")}</span>;
	const level =
		variant === "rows" || !levelShown(chosen) ? null : (
			<span className={styles.level} data-providers-thinking="">
				{value.thinking}
			</span>
		);
	if (chosen === undefined)
		return (
			<span className={styles.choice} data-providers-gone={variant === "ghost" ? undefined : ""}>
				{variant === "ghost" ? null : <WarningIcon aria-label={p("notAvailable")} />}
				<span className={styles.name} data-providers-name="">
					{value.model}
				</span>
				{variant === "ghost" ? null : <span className={styles.muted}>{p("notAvailable")}</span>}
				{level === null ? null : <Dot />}
				{level}
			</span>
		);
	return (
		<span className={styles.choice}>
			<span className={styles.maker}>
				<Mark providerTitle={chosen.providerTitle} info={chosen.info} providerName={chosen.providerName} />
			</span>
			<span className={styles.name} data-providers-name="">
				{labelOf(chosen)}
			</span>
			{variant === "rows" ? <span className={styles.muted}>({chosen.providerTitle})</span> : null}
			{level === null ? null : <Dot />}
			{level}
		</span>
	);
}

/** The dot between the name and the level. */
function Dot() {
	return (
		<span aria-hidden="true" className={styles.dot}>
			·
		</span>
	);
}

/** Whether a choice has a level to show: its model reasons, or is no longer offered (nothing says it doesn't). */
function levelShown(chosen: ListedModel | undefined): boolean {
	return chosen === undefined || chosen.info.reasoning;
}

/** The choice's words for its trigger's name: "Model: Opus 5.5, max". */
function triggerName(model: string, value: ModelChoice | null, chosen: ListedModel | undefined, none: string): string {
	if (value === null) return `${model}: ${none}`;
	const name = chosen === undefined ? value.model : labelOf(chosen);
	return levelShown(chosen) ? `${model}: ${name}, ${value.thinking}` : `${model}: ${name}`;
}

/**
 * The trigger in `variant`'s look: a toolbar's ghost button (the accent fill under the pointer and while its card is
 * open, as Amp's), a form's field, a Settings row's value (its press stretched over the row); the last two with ▾.
 * `loading`: inert, a skeleton for its words.
 */
function Trigger({
	variant,
	loading = false,
	children,
	...props
}: {
	readonly variant: ModelPickerVariant;
	readonly loading?: boolean;
	readonly children: ReactNode;
	readonly inert?: boolean;
	readonly ref?: Ref<HTMLButtonElement>;
	readonly "aria-label"?: string;
	readonly onClick?: () => void;
}) {
	return (
		<button
			{...props}
			className={variant === "rows" ? styles.rowTrigger : `${styles.trigger} ${styles[variant]}`}
			data-providers-model-trigger=""
			data-providers-picker={loading ? "loading" : "pick"}
			type="button"
		>
			{children}
			{variant === "ghost" ? null : (
				<span className={styles.chevronDown}>
					<ChevronDownIcon />
				</span>
			)}
		</button>
	);
}

/** A touch screen: where an open from code opens the card as a tap does, the focus on the card, not a row. */
const TOUCH = "(pointer: coarse)";

/** The model choice a picker can change. */
type Selection = {
	readonly models: readonly ProviderRows[];
	readonly value: ModelChoice | null;
	readonly chosen: ListedModel | undefined;
	readonly onChange: (choice: ModelChoice) => void;
	readonly onNone: (() => void) | undefined;
};

/**
 * The trigger and its card. A composer's handle opens it as a press does; the add sheet for a model provider, asked
 * from an empty card, opens once the card has closed.
 */
function PickModel({
	models,
	value,
	chosen,
	onChange,
	onNone,
	returnFocus,
	variant,
	addProvidersAt,
	handle,
	rowTrigger,
}: Selection & {
	readonly variant: ModelPickerVariant;
	readonly returnFocus: (() => void) | undefined;
	readonly addProvidersAt: WorkspaceId | undefined;
	readonly handle?: Ref<ModelPickerHandle> | undefined;
	readonly rowTrigger?: Ref<HTMLButtonElement>;
}) {
	const p = useMessages(providerMessages).t;
	const popup = usePopup();
	const narrow = useNarrowViewport();
	const focus = useFocusBack(returnFocus);
	// Opened from code on a touch screen: the card takes the focus, as after a tap, so no row is ringed. Set by each
	// open.
	const [asTap, setAsTap] = useState(false);
	useImperativeHandle(
		handle,
		() => ({
			open: () => {
				setAsTap(matchMedia(TOUCH).matches);
				popup.onOpenChange(true);
			},
		}),
		[popup],
	);
	const [adding, setAdding] = useState(false);
	/** Closes the card, the focus going back (`said`, a change to tell from the trigger). */
	const close = (said?: string) => {
		popup.onOpenChange(false);
		if (said !== undefined) focus.said(said);
		focus.back();
	};
	const pick = (next: ListedModel) => {
		if (value !== null && value.provider === next.provider && value.model === next.info.model) return close();
		onChange({ provider: next.provider, model: next.info.model, thinking: value?.thinking ?? FIRST_LEVEL });
		close(p("pickedModel", next.info.name, next.providerTitle));
	};
	const level = (next: ThinkingLevel) => {
		if (value === null || next === value.thinking) return close();
		onChange({ ...value, thinking: next });
		close(p("pickedLevel", next));
	};
	const none =
		onNone === undefined
			? undefined
			: () => {
					if (value !== null) onNone();
					close();
				};
	const offered = models.some((row) => row.models.length !== 0);
	const add =
		offered || addProvidersAt === undefined
			? undefined
			: () => {
					popup.onOpenChange(false);
					setAdding(true);
				};
	const ghost = variant === "ghost";
	return (
		<>
			<Popover.Root popup={popup}>
				<Popover.Trigger
					render={
						<Trigger
							aria-label={triggerName(p("model"), value, chosen, p("chooseModel"))}
							onClick={() => {
								// A press on the trigger of an open card closes it: the focus goes back too.
								if (popup.open) focus.back();
								else setAsTap(false);
							}}
							ref={rowTrigger ?? focus.trigger}
							variant={variant}
						>
							<Choice chosen={chosen} none={p("chooseModel")} value={value} variant={variant} />
						</Trigger>
					}
				/>
				<Popover.Portal>
					<Popover.Positioner
						align={ghost || narrow ? "start" : "end"}
						collisionPadding={8}
						side={ghost ? "top" : "bottom"}
						sideOffset={6}
					>
						<Popover.Popup
							aria-label={p("chooseModel")}
							className={`${styles.card} ${styles.card}`}
							data-amp-model-card=""
							data-narrow={narrow ? "" : undefined}
							data-providers-models=""
							finalFocus={focus.finalFocus}
							initialFocus={asTap ? focus.popup : true}
							onKeyDown={(event) => {
								// Escape in the card, not in a panel of it (a portal, which React bubbles through).
								if (event.key === "Escape" && focus.popup.current?.contains(event.target as Node)) focus.back();
							}}
							ref={focus.popup}
						>
							<ModelCard
								add={add}
								level={level}
								narrow={narrow}
								none={none}
								pick={pick}
								rows={models}
								value={value}
							/>
						</Popover.Popup>
					</Popover.Positioner>
				</Popover.Portal>
			</Popover.Root>
			{adding && addProvidersAt !== undefined ? (
				<AddThing
					kind={ModelProvider}
					onAdded={() => setAdding(false)}
					onClose={() => setAdding(false)}
					workspace={addProvidersAt}
				/>
			) : null}
		</>
	);
}

/**
 * Where the focus goes as the card closes, with `returnFocus` given: there at once after a pick, Escape or a press on
 * the trigger (not when the card unmounts after its fade, a key typed meanwhile landing in the closing card), the pick
 * said from the trigger, which a screen reader no longer reads; and as the card unmounts, there too if the focus is on
 * nothing (a press outside) or still in the card, any other control keeping it. Without it, Base UI's default: the
 * trigger.
 */
function useFocusBack(returnFocus: (() => void) | undefined) {
	const trigger = useRef<HTMLButtonElement>(null);
	const popup = useRef<HTMLDivElement>(null);
	return useMemo(() => {
		const back = (): void => {
			// A microtask: the card's own close handling focuses within it after this returns.
			if (returnFocus !== undefined) queueMicrotask(returnFocus);
		};
		const said = (text: string): void => {
			if (returnFocus !== undefined && trigger.current !== null) announce(text, trigger.current);
		};
		const finalFocus = (): false => {
			const focused = document.activeElement;
			const onNothing = (focused === null || focused === document.body) && getSelection()?.isCollapsed !== false;
			if (onNothing || popup.current?.contains(focused)) returnFocus?.();
			return false;
		};
		return { trigger, popup, back, said, finalFocus: returnFocus === undefined ? undefined : finalFocus };
	}, [returnFocus]);
}

/**
 * The picker as Settings rows: "Model" and, while the model reasons or is no longer offered, "Thinking", each its value
 * at the end. Model opens the card on a desktop, the plain list in a sheet on a phone; Thinking a short list at both.
 */
function Rows({
	models,
	value,
	chosen,
	onChange,
	onNone,
}: Omit<Selection, "onChange"> & { readonly onChange: ((choice: ModelChoice) => void) | undefined }) {
	const p = useMessages(providerMessages).t;
	const level = value !== null && levelShown(chosen);
	if (onChange === undefined)
		return (
			<>
				<ValueRow label={p("model")} value={<Choice chosen={chosen} value={value} variant="rows" />} />
				{level ? <ValueRow label={p("thinking")} value={value.thinking} /> : null}
			</>
		);
	return (
		<>
			<ModelRow chosen={chosen} models={models} onChange={onChange} onNone={onNone} value={value} />
			{level ? <ValueRow control={<LevelList onChange={onChange} value={value} />} label={p("thinking")} /> : null}
		</>
	);
}

/**
 * Settings' Model row: the card on a desktop; on a phone the row opens the plain list in a sheet. An open sheet stays,
 * as a modal, when the window widens; its close gives the focus to the desktop trigger.
 */
function ModelRow(props: Selection) {
	const p = useMessages(providerMessages).t;
	const narrow = useNarrowViewport();
	const [open, setOpen] = useState(false);
	const desktop = useRef<HTMLButtonElement>(null);
	const wasOpen = useRef(false);
	useLayoutEffect(() => {
		if (wasOpen.current && !open) desktop.current?.focus({ preventScroll: true });
		wasOpen.current = open;
	}, [open]);
	if (!narrow && !open)
		return (
			<ValueRow
				control={
					<PickModel
						{...props}
						addProvidersAt={undefined}
						returnFocus={undefined}
						rowTrigger={desktop}
						variant="rows"
					/>
				}
				label={p("model")}
			/>
		);
	return (
		<>
			<ValueRow
				data={{ "data-providers-model-trigger": "", "data-providers-picker": "pick" }}
				label={p("model")}
				onChoose={() => setOpen(true)}
				value={<Choice chosen={props.chosen} none={p("chooseModel")} value={props.value} variant="rows" />}
			/>
			{open ? <SheetModels {...props} onClose={() => setOpen(false)} /> : null}
		</>
	);
}

/** The phone's sheet of every model, searched, "No model" first where it is offered. */
function SheetModels({
	models,
	value,
	chosen,
	onChange,
	onNone,
	onClose,
}: Selection & { readonly onClose: () => void }) {
	const p = useMessages(providerMessages).t;
	return (
		<RowSheet
			Icon={SmartToyIcon}
			line={<Choice chosen={chosen} value={value} variant="rows" />}
			onClose={onClose}
			title={p("model")}
		>
			{({ close }) => (
				<div className={styles.sheet} data-providers-models="">
					<ModelSearch
						before={
							onNone === undefined ? undefined : (
								<button
									className={styles.sheetNone}
									data-providers-no-model=""
									onClick={() => {
										if (value !== null) onNone();
										close();
									}}
									type="button"
								>
									{p("noModelRow")}
								</button>
							)
						}
						onPick={(next) => {
							if (value === null || value.provider !== next.provider || value.model !== next.info.model)
								onChange({
									provider: next.provider,
									model: next.info.model,
									thinking: value?.thinking ?? FIRST_LEVEL,
								});
							close();
						}}
						rows={models}
						value={value}
					/>
				</div>
			)}
		</RowSheet>
	);
}

/** Settings' Thinking row's list: Pi's levels in Elanor's dropdown; the level there, picked again, changes nothing. */
function LevelList({
	value,
	onChange,
}: {
	readonly value: ModelChoice;
	readonly onChange: (choice: ModelChoice) => void;
}) {
	const p = useMessages(providerMessages).t;
	const popup = usePopup();
	return (
		<Dropdown.Root
			onOpenChange={popup.onOpenChange}
			onValueChange={(next: ThinkingLevel | null) => {
				if (next !== null && next !== value.thinking) onChange({ ...value, thinking: next });
			}}
			open={popup.open}
			value={value.thinking}
		>
			<Dropdown.Trigger
				aria-label={p("thinkingLevel")}
				className={styles.rowTrigger}
				data-providers-picker="pick"
				data-providers-thinking=""
				density="compact"
				variant="ghost"
			>
				<Dropdown.Value />
				<Dropdown.Icon />
			</Dropdown.Trigger>
			<Dropdown.Portal>
				<Dropdown.Positioner>
					<Dropdown.Popup data-providers-levels="">
						<Dropdown.List>
							{THINKING_LEVELS.map((each) => (
								<Dropdown.Item data-providers-level={each} key={each} value={each}>
									<Dropdown.ItemText>{each}</Dropdown.ItemText>
									<Dropdown.ItemIndicator data-providers-check="" />
								</Dropdown.Item>
							))}
						</Dropdown.List>
					</Dropdown.Popup>
				</Dropdown.Positioner>
			</Dropdown.Portal>
		</Dropdown.Root>
	);
}
