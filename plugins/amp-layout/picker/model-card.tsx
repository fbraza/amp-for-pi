// The picker's card, as Amp's: on the left the short list (`short-list.ts`), each row the model's maker, its name over
// a muted tagline, the billing model provider's mark and a check on the model in use; under a hairline Thinking (the
// thinking level, Pi's levels in Pi's words) and Other models (every model, searched), each opening a panel beside it;
// on the right what the highlighted row is (the one under the pointer, else the one with the focus): its full name,
// what it is for, its model provider, context, thinking and price, and what its account has left this week (`usage.ts`;
// a read of it that failed says so). On a phone one column: no panel beside the list, the usage line under it.
//
// The list is a menu: one row takes the Tab stop, the arrows move it (Home, End, → opens a panel, ← closes one), Enter
// picks. The panels are popovers of their own nested in the card's (Base UI's popovers know their nesting: a press in
// a panel is no press outside the card), since Pi lets no plugin use Base UI's submenu parts. Other models is Elanor's
// searchable list drawn inline in its panel, so the search, the highlight and Enter are Elanor's.

import { Button, Meter, SearchableDropdown, Text } from "@earendil-works/elanor-react";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { THINKING_LEVELS } from "@earendil-works/pi-roam/v1/harness";
import { type ModelInfo, type ProviderRows, messages as providerMessages } from "@earendil-works/pi-roam/v1/providers";
import { Popover, type Popup, useMessages, usePopup } from "@earendil-works/pi-roam/v1/web";
import { ProviderMark } from "@earendil-works/pi-roam/v1/web/providers";
import { type KeyboardEvent, memo, type ReactNode, useMemo, useState } from "react";
import { useNow } from "../sessions/use-now.ts";
import { CheckLineIcon, ChevronRightIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import styles from "../styles/model-picker.module.css";
import { makerKind, makerOf, providerKind } from "./makers.ts";
import { groupsOf, searched } from "./other-models.ts";
import { contextWords, familyOf, type ListedModel, labelOf, listedOf, shortListOf } from "./short-list.ts";
import { moneyWords, timeWords, untilWords, useWeeklyUsage, type WeeklyUsage } from "./usage.ts";

/** A thinking level (the harness's). */
export type ThinkingLevel = ModelChoice["thinking"];

/** What the card picks among, and what a pick does. */
export type CardChoices = {
	readonly rows: readonly ProviderRows[];
	readonly value: ModelChoice | null;
	readonly pick: (model: ListedModel) => void;
	readonly level: (level: ThinkingLevel) => void;
	/** "No model" first, its pick; none: not offered. */
	readonly none: (() => void) | undefined;
	/** Opens the add sheet for a model provider, from a card with no models; none: it only says there are none. */
	readonly add: (() => void) | undefined;
};

/** The card (see the file's head); `narrow`, a phone's one column. */
export function ModelCard({ narrow, ...choices }: CardChoices & { readonly narrow: boolean }) {
	if (!choices.rows.some((row) => row.models.length !== 0)) return <NoModels add={choices.add} />;
	return <Card narrow={narrow} {...choices} />;
}

/** What a card with no models says, and the way to add a model provider. */
function NoModels({ add }: { readonly add: (() => void) | undefined }) {
	const p = useMessages(providerMessages).t;
	return (
		<div className={styles.none} data-providers-no-models="">
			<Text>{p("noModelsHere")}</Text>
			{add === undefined ? null : (
				<Button data-providers-add-provider="" hierarchy="secondary" onClick={add}>
					{p("addProvider")}
				</Button>
			)}
		</div>
	);
}

/** The id of the card's "No model" row, Thinking and Other models in the menu; a model's row is its key. */
const NONE_ITEM = "none";
const THINKING_ITEM = "thinking";
const OTHER_ITEM = "other";

function Card({ rows, value, pick, level, none, narrow }: CardChoices & { readonly narrow: boolean }) {
	const p = useMessages(providerMessages).t;
	const list = useMemo(() => shortListOf(rows, value), [rows, value]);
	const current = useMemo(() => (value === null ? undefined : listedOf(rows, value)), [rows, value]);
	const currentKey = current?.key;
	// The row with the Tab stop, and the row the panel shows: the model in use at first.
	const first = currentKey ?? (none === undefined ? list.models[0]?.key : NONE_ITEM);
	const [active, setActive] = useState(first);
	const [highlight, setHighlight] = useState(currentKey);
	const shown = list.models.find((model) => model.key === highlight) ?? current ?? list.models[0];
	// The model doesn't reason: no level to choose. One not offered (nothing says it doesn't) or none chosen keeps it.
	const reasons = value !== null && (current === undefined || current.info.reasoning);
	// Thinking's and Other models' panels, open over the side panel's column: the side panel hides while one is.
	const thinking = usePopup();
	const others = usePopup();
	const item = (id: string) => ({
		"data-amp-item": id,
		tabIndex: active === id ? 0 : -1,
		onFocus: () => setActive(id),
	});
	return (
		<div className={styles.columns} data-narrow={narrow ? "" : undefined}>
			<div className={styles.main}>
				<div
					aria-label={p("modelsTitle")}
					className={styles.menu}
					data-amp-all={list.all ? "" : undefined}
					onKeyDown={rove}
					role="menu"
				>
					<div className={styles.list}>
						{none === undefined ? null : (
							<button
								{...item(NONE_ITEM)}
								aria-checked={value === null}
								className={styles.plainItem}
								data-providers-no-model=""
								onClick={none}
								role="menuitemradio"
								type="button"
							>
								<span className={styles.plainLabel}>{p("noModelRow")}</span>
								<span className={styles.check}>{value === null ? <CheckLineIcon /> : null}</span>
							</button>
						)}
						{list.models.map((model) => (
							<ModelItem
								current={model.key === currentKey}
								highlighted={model.key === shown?.key}
								item={item(model.key)}
								key={model.key}
								model={model}
								onHighlight={setHighlight}
								onPick={pick}
							/>
						))}
					</div>
					<hr className={styles.separator} />
					<ThinkingRow
						item={item(THINKING_ITEM)}
						level={level}
						narrow={narrow}
						popup={thinking}
						reasons={reasons}
						value={value}
					/>
					{list.all ? null : (
						<OtherModels
							current={value}
							item={item(OTHER_ITEM)}
							narrow={narrow}
							onPick={pick}
							popup={others}
							rows={rows}
						/>
					)}
				</div>
				{narrow && shown !== undefined ? <UsageLine model={shown} /> : null}
			</div>
			{narrow || shown === undefined ? null : <Detail hidden={thinking.open || others.open} model={shown} />}
		</div>
	);
}

/** A menu row's props: its id, its Tab stop, and what its focus does. */
type ItemProps = {
	readonly "data-amp-item": string;
	readonly tabIndex: number;
	readonly onFocus: () => void;
};

/**
 * The arrows over a menu's rows (`[data-amp-item]` within it: a nested panel's rows are in a portal, out of its
 * reach): down and up wrap, Home and End go to the ends, → opens the panel of a row that has one.
 */
function rove(event: KeyboardEvent<HTMLElement>): void {
	const rows = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-amp-item]")];
	// The focus is on one of them, or the key is not the menu's.
	const at = rows.indexOf(document.activeElement as HTMLElement);
	if (at === -1) return;
	const next = (() => {
		switch (event.key) {
			case "ArrowDown":
				return (at + 1) % rows.length;
			case "ArrowUp":
				return (at - 1 + rows.length) % rows.length;
			case "Home":
				return 0;
			case "End":
				return rows.length - 1;
			case "ArrowRight":
				if (rows[at]!.hasAttribute("data-amp-opens") && rows[at]!.getAttribute("aria-disabled") !== "true")
					rows[at]!.click();
				return undefined;
			default:
				return undefined;
		}
	})();
	if (next === undefined) return;
	event.preventDefault();
	rows[next]!.focus();
}

/** A model's row (see the file's head): highlighted under the pointer and with the focus, picked on a press. */
function ModelItem({
	model,
	current,
	highlighted,
	item,
	onPick,
	onHighlight,
}: {
	readonly model: ListedModel;
	readonly current: boolean;
	/** The row the panel shows: filled, as the one under the pointer or with the focus is. */
	readonly highlighted: boolean;
	readonly item: ItemProps;
	readonly onPick: (model: ListedModel) => void;
	readonly onHighlight: (key: string) => void;
}) {
	const { t } = useMessages(messages);
	return (
		<button
			{...item}
			aria-checked={current}
			className={styles.item}
			data-amp-highlighted={highlighted ? "" : undefined}
			data-amp-model={model.info.model}
			onClick={() => onPick(model)}
			onFocus={() => {
				item.onFocus();
				onHighlight(model.key);
			}}
			onPointerMove={(event) => {
				if (event.pointerType === "mouse") onHighlight(model.key);
			}}
			role="menuitemradio"
			type="button"
		>
			<span className={styles.maker}>
				<MakerMark model={model} />
			</span>
			<span className={styles.itemText}>
				<span className={styles.itemName}>{labelOf(model)}</span>
				<span className={styles.tagline}>
					{model.short?.tagline ?? t("autoTagline", model.providerTitle, contextWords(model.info.contextWindow))}
				</span>
			</span>
			<AccountMark labelled model={model} />
			<span className={styles.check}>{current ? <CheckLineIcon /> : null}</span>
		</button>
	);
}

/**
 * A model's maker's mark (`makers.ts`), or its model provider's when its maker isn't known; read out as "Made by …" only where
 * no name stands beside it (`labelled`).
 */
export function MakerMark({ model, labelled = false }: { readonly model: ListedModel; readonly labelled?: boolean }) {
	return (
		<Mark
			info={model.info}
			labelled={labelled}
			providerName={model.providerName}
			providerTitle={model.providerTitle}
		/>
	);
}

/** The mark of the maker of `info`, else of its model provider (`providerName`, named `providerTitle`). */
export function Mark({
	info,
	providerName,
	providerTitle,
	labelled = false,
}: {
	readonly info: Pick<ModelInfo, "model" | "name">;
	readonly providerName: string;
	readonly providerTitle: string;
	readonly labelled?: boolean;
}) {
	const maker = makerOf(info.model, info.name);
	if (maker === undefined)
		return <ProviderMark kind={providerKind(providerName)} labelled={labelled} name={providerTitle} />;
	return <ProviderMark kind={makerKind(maker)} labelled={labelled} name={maker.name} />;
}

/**
 * A model provider's mark, as Amp's: one colour, the text's, faded (`.providerMark`), whatever the mark's own colours
 * (Radius's symbol, OpenRouter's glyph); read out under the model provider's name where none stands beside it (`labelled`).
 */
function AccountMark({
	model,
	labelled = false,
}: {
	readonly model: { readonly providerName: string; readonly providerTitle: string };
	readonly labelled?: boolean;
}) {
	return (
		<span className={styles.providerMark}>
			<ProviderMark kind={providerKind(model.providerName)} labelled={labelled} name={model.providerTitle} />
		</span>
	);
}

/** The row's look for Thinking and Other models: its words, its value muted at the end, the chevron. */
function OpensRow({ label, value }: { readonly label: string; readonly value?: ReactNode }) {
	return (
		<>
			<span className={styles.plainLabel}>{label}</span>
			{value === undefined ? null : <span className={styles.plainValue}>{value}</span>}
			<span className={styles.chevron}>
				<ChevronRightIcon />
			</span>
		</>
	);
}

/** Where a panel opens: beside the card on a desktop, over it on a phone (no room beside). */
function panelSide(narrow: boolean) {
	return narrow ? ("top" as const) : ("inline-end" as const);
}

/**
 * Thinking: the thinking level, a panel of Pi's levels; disabled while the model doesn't reason (or none is chosen),
 * saying so to a screen reader. A level picked again changes nothing.
 */
function ThinkingRow({
	value,
	reasons,
	level,
	narrow,
	item,
	popup,
}: {
	readonly value: ModelChoice | null;
	readonly reasons: boolean;
	readonly level: (level: ThinkingLevel) => void;
	readonly narrow: boolean;
	readonly item: ItemProps;
	readonly popup: Popup;
}) {
	const { t } = useMessages(messages);
	const p = useMessages(providerMessages).t;
	if (!reasons || value === null)
		return (
			<button
				{...item}
				aria-description={t("notThinking")}
				aria-disabled="true"
				className={styles.plainItem}
				data-amp-thinking=""
				data-amp-opens=""
				role="menuitem"
				type="button"
			>
				<OpensRow label={t("thinking")} />
			</button>
		);
	return (
		<Popover.Root popup={popup}>
			<Popover.Trigger
				render={
					<button
						{...item}
						className={styles.plainItem}
						data-amp-thinking=""
						data-amp-opens=""
						role="menuitem"
						type="button"
					/>
				}
			>
				<OpensRow label={t("thinking")} value={value.thinking} />
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Positioner align="end" side={panelSide(narrow)} sideOffset={10}>
					<Popover.Popup
						aria-label={p("thinkingLevel")}
						className={`${styles.panel} ${styles.panel} ${styles.levels}`}
						data-amp-levels=""
						onKeyDown={(event) => {
							if (event.key === "ArrowLeft") popup.onOpenChange(false);
						}}
					>
						<Levels
							current={value.thinking}
							pick={(next) => {
								popup.onOpenChange(false);
								level(next);
							}}
						/>
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

/** Pi's thinking levels as a menu, `current` checked and with the Tab stop. */
function Levels({ current, pick }: { readonly current: ThinkingLevel; readonly pick: (level: ThinkingLevel) => void }) {
	const p = useMessages(providerMessages).t;
	const [active, setActive] = useState<ThinkingLevel>(current);
	return (
		<div aria-label={p("thinkingLevel")} className={styles.list} onKeyDown={rove} role="menu">
			{THINKING_LEVELS.map((each) => (
				<button
					aria-checked={each === current}
					className={styles.plainItem}
					data-amp-item={each}
					data-providers-level={each}
					key={each}
					onClick={() => pick(each)}
					onFocus={() => setActive(each)}
					role="menuitemradio"
					tabIndex={each === active ? 0 : -1}
					type="button"
				>
					<span className={styles.plainLabel}>{each}</span>
					<span className={styles.check}>{each === current ? <CheckLineIcon /> : null}</span>
				</button>
			))}
		</div>
	);
}

/** Other models: every model in a panel, searched (`ModelSearch`). */
function OtherModels({
	rows,
	current,
	onPick,
	narrow,
	item,
	popup,
}: {
	readonly rows: readonly ProviderRows[];
	readonly current: ModelChoice | null;
	readonly onPick: (model: ListedModel) => void;
	readonly narrow: boolean;
	readonly item: ItemProps;
	readonly popup: Popup;
}) {
	const { t } = useMessages(messages);
	return (
		<Popover.Root popup={popup}>
			<Popover.Trigger
				render={
					<button
						{...item}
						className={styles.plainItem}
						data-amp-opens=""
						data-amp-other-models=""
						role="menuitem"
						type="button"
					/>
				}
			>
				<OpensRow label={t("otherModels")} />
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Positioner align="end" side={panelSide(narrow)} sideOffset={10}>
					<Popover.Popup
						aria-label={t("otherModels")}
						className={`${styles.panel} ${styles.panel} ${styles.others}`}
						data-amp-others=""
					>
						<ModelSearch
							onPick={(model) => {
								popup.onOpenChange(false);
								onPick(model);
							}}
							rows={rows}
							value={current}
						/>
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

/**
 * Every model, searched: Elanor's searchable list drawn inline, grouped by model provider before anything is typed, ranked
 * while searching (`other-models.ts`); `before`, rows above the list (a Settings sheet's "No model"). Enter takes the
 * first result while typing, until another is highlighted.
 */
export function ModelSearch({
	rows,
	value,
	onPick,
	before,
}: {
	readonly rows: readonly ProviderRows[];
	readonly value: ModelChoice | null;
	readonly onPick: (model: ListedModel) => void;
	readonly before?: ReactNode;
}) {
	const p = useMessages(providerMessages).t;
	const [query, setQuery] = useState("");
	const groups = useMemo(() => groupsOf(rows, value?.provider), [rows, value?.provider]);
	const all = useMemo(() => groups.flatMap((group) => group.models), [groups]);
	const found = useMemo(() => searched(all, query), [all, query]);
	const selected = useMemo(
		() =>
			value === null
				? null
				: (all.find((model) => model.provider === value.provider && model.info.model === value.model) ?? null),
		[all, value],
	);
	return (
		<SearchableDropdown.Root
			autoHighlight
			filteredItems={found ?? all}
			inline
			inputValue={query}
			isItemEqualToValue={sameModel}
			items={all}
			itemToStringLabel={labelOf}
			onInputValueChange={setQuery}
			onValueChange={(next: ListedModel | null) => {
				if (next !== null) onPick(next);
			}}
			open
			value={selected}
		>
			<SearchableDropdown.InputGroup className={styles.searchGroup}>
				<SearchableDropdown.Input
					aria-label={p("search")}
					className={styles.searchInput}
					data-providers-search=""
					placeholder={p("search")}
				/>
			</SearchableDropdown.InputGroup>
			{before}
			<SearchableDropdown.Empty>{p("noneFound")}</SearchableDropdown.Empty>
			<SearchableDropdown.List aria-label={p("modelsTitle")} className={styles.searchList}>
				{found !== undefined
					? found.map((model) => <SearchItem key={model.key} model={model} withProvider />)
					: groups.map((group) => (
							<SearchableDropdown.Group data-amp-provider-group={group.provider} key={group.provider}>
								<SearchableDropdown.GroupLabel className={styles.groupLabel}>
									<AccountMark model={group} />
									{group.providerTitle}
								</SearchableDropdown.GroupLabel>
								{group.models.map((model) => (
									<SearchItem key={model.key} model={model} withProvider={false} />
								))}
							</SearchableDropdown.Group>
						))}
			</SearchableDropdown.List>
		</SearchableDropdown.Root>
	);
}

/** Two listed models are one choice: one model provider's one model. A function of its own, as Base UI wants a stable one. */
function sameModel(a: ListedModel, b: ListedModel): boolean {
	return a.key === b.key;
}

/**
 * A searched model's row: its maker, its name, its model provider while searching (no group names it then), the check.
 * Memoized: a model keeps its object while the rows stay, so a keystroke renders only the rows that came or went.
 */
const SearchItem = memo(function SearchItem({
	model,
	withProvider,
}: {
	readonly model: ListedModel;
	readonly withProvider: boolean;
}) {
	return (
		<SearchableDropdown.Item className={styles.searchItem} data-providers-model={model.info.model} value={model}>
			<span className={styles.maker}>
				<MakerMark model={model} />
			</span>
			<span className={styles.searchName}>{model.info.name}</span>
			{withProvider ? <span className={styles.searchProvider}>{model.providerTitle}</span> : null}
			<SearchableDropdown.ItemIndicator data-providers-check="" />
		</SearchableDropdown.Item>
	);
});

/**
 * What the panel says of a model (see the file's head). `hidden` while Thinking's or Other models' panel stands over its
 * column: it keeps its place, so the card keeps its size, and shows nothing behind the panel.
 */
function Detail({ model, hidden }: { readonly model: ListedModel; readonly hidden: boolean }) {
	const { t } = useMessages(messages);
	const { info } = model;
	const priced = info.cost.input > 0 || info.cost.output > 0;
	return (
		<div
			aria-hidden={hidden ? true : undefined}
			className={styles.detail}
			data-amp-model-detail={info.model}
			data-hidden={hidden ? "" : undefined}
		>
			<div className={styles.detailHead}>
				<span className={styles.maker}>
					<MakerMark model={model} />
				</span>
				<span className={styles.detailName}>{model.short?.full ?? info.name}</span>
			</div>
			{model.short === undefined ? null : <p className={styles.description}>{model.short.description}</p>}
			<dl className={styles.facts}>
				<dt>{t("providerFact")}</dt>
				<dd className={styles.providerFactValue}>
					<AccountMark model={model} />
					{model.providerTitle}
				</dd>
				<dt>{t("contextFact")}</dt>
				<dd>{contextWords(info.contextWindow)}</dd>
				<dt>{t("thinkingFact")}</dt>
				<dd>{info.reasoning ? t("yes") : t("no")}</dd>
				{priced ? (
					<>
						<dt>{t("priceFact")}</dt>
						<dd>{t("price", priceWords(info.cost.input), priceWords(info.cost.output))}</dd>
					</>
				) : null}
			</dl>
			<UsageLine model={model} />
		</div>
	);
}

/** A price per million tokens, in dollars as pi-ai gives them: "$5", "$0.28". */
function priceWords(dollars: number): string {
	return moneyWords(dollars, "USD").replace(/\.00$/, "");
}

/**
 * What the model's account has left this week (`useWeeklyUsage`), as `UsageShown` draws it; nothing while there is
 * none to show.
 */
export function UsageLine({ model }: { readonly model: ListedModel }) {
	const usage = useWeeklyUsage(model.provider, familyOf(model));
	return usage === undefined ? null : <UsageShown usage={usage} />;
}

/** The label of a limit's window by its period; a week's without one. */
const LIMIT_LABEL = {
	five_hours: "fiveHourLimit",
	day: "dailyLimit",
	week: "weeklyLimit",
	month: "monthlyLimit",
} as const;

/**
 * One usage line: "Weekly limit" (or its period's: monthly, daily, 5-hour) and "95% left · resets in 5d 19h" over a
 * bar of what is left, amber under a quarter, red under a tenth; or "$12.40 credits left" alone. After a read that
 * failed: its words alone when there are no figures; under figures of an earlier read their time and the words, the
 * bar dimmed, since they are not the account's now.
 */
export function UsageShown({ usage }: { readonly usage: WeeklyUsage }) {
	const { t } = useMessages(messages);
	const resetsAt = usage.kind === "window" ? (usage.resetsAt ?? undefined) : undefined;
	const now = useNow(resetsAt);
	if (usage.kind === "failed")
		return (
			<div className={styles.usage} data-amp-usage="failed">
				<span className={styles.usageNote} title={usage.error}>
					{t("usageFailed", usage.error)}
				</span>
			</div>
		);
	const stale =
		usage.stale === undefined ? undefined : t("usageStale", timeWords(usage.stale.readAt), usage.stale.error);
	const note =
		stale === undefined ? null : (
			<span className={styles.usageNote} data-amp-usage-stale="" title={usage.stale?.error}>
				{stale}
			</span>
		);
	if (usage.kind === "credits")
		return (
			<div className={styles.usage} data-amp-usage="credits">
				<span className={styles.usageValue}>{t("creditsLeft", moneyWords(usage.remaining, usage.currency))}</span>
				{note}
			</div>
		);
	const left = Math.max(0, Math.min(100, Math.round((1 - usage.used) * 100)));
	const resets = resetsAt === undefined ? undefined : untilWords(resetsAt, now);
	const figures = resets === undefined ? t("left", left) : `${t("left", left)} · ${t("resetsIn", resets)}`;
	// A meter's children are presentational: what the note says is in its value's words too.
	const said = stale === undefined ? figures : `${figures} · ${stale}`;
	return (
		<Meter.Root
			className={styles.usage}
			data-amp-usage="window"
			data-stale={stale === undefined ? undefined : ""}
			getAriaValueText={() => said}
			semantic={left < 10 ? "negative" : left < 25 ? "warning" : undefined}
			value={left}
		>
			<span className={styles.usageHead}>
				<Meter.Label className={styles.usageLabel}>{t(LIMIT_LABEL[usage.period ?? "week"])}</Meter.Label>
				<span className={styles.usageValue}>
					<span className={styles.usageLeft}>{t("left", left)}</span>
					{resets === undefined ? null : ` · ${t("resetsIn", resets)}`}
				</span>
			</span>
			<Meter.Track className={styles.track}>
				<Meter.Indicator className={styles.indicator} />
			</Meter.Track>
			{note}
		</Meter.Root>
	);
}
