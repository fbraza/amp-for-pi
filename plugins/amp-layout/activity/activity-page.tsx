// The Activity page, after Amp's Usage page: the person's sessions over the last 7, 14, 30 or 90 days, each a lane of
// dots (a dot a slot it spent in, its area by tokens or by dollars, a thin line through a session's dots), a tip naming
// the session under the pointer or the focus with what it spent and when; under the chart the window's total, then
// what it spent by provider ("From") and by model, the most first, in two columns. Tokens | Cost and the windows at its
// top right; while the server still gathers older sessions' history, a line says how far it is.
//
// It is a modal route (`route.ts`) drawn in the coding app's main area: a portal into the app's `<main>`, filling it
// over whatever it shows (`layout.css` places it). Where no coding app is on the page (a link opened in another app),
// it shows in Pi's sheet instead. Escape inside it closes it, as Back does.
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { BUILT_IN_PROVIDERS, type ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { SheetFrame, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ModalRouteProps } from "@earendil-works/pi-roam/v1/web/kit";
import { useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { type CSSProperties, Fragment, type ReactNode, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { ActivityRead, ModelSpent } from "../contract.ts";
import { folded } from "../picker/makers.ts";
import { messages } from "../shared/messages.ts";
import styles from "../styles/activity.module.css";
import {
	type Chart,
	chartOf,
	type Day,
	daysOf,
	type Lane,
	type Measure,
	RANGES,
	type Range,
	radiusOf,
	totalsOf,
} from "./chart.ts";
import { costText, spanText, tokensText } from "./format.ts";
import { activityPreview } from "./preview.ts";
import type { ActivityView } from "./route.ts";
import { TOOLS_PROVIDER } from "./usage-rows.ts";
import { useActivity } from "./use-activity.ts";

/** The modal route: the page in the coding app's main area, else in a sheet. */
export function ActivityModal({ close, route }: ModalRouteProps<ActivityView>) {
	const { t } = useMessages(messages);
	const main = useMainArea();
	const page = <ActivityPage onView={route.replace} view={route.value} />;
	if (main === null)
		return (
			<SheetFrame onClose={close} title={t("activity")}>
				{page}
			</SheetFrame>
		);
	return createPortal(
		<section
			aria-label={t("activity")}
			className={styles.screen}
			data-amp-activity=""
			onKeyDown={(event) => {
				if (event.key === "Escape" && !event.defaultPrevented) close();
			}}
		>
			{page}
		</section>,
		main,
	);
}

/** The coding app's main area on the page now. */
const find = () => document.querySelector<HTMLElement>("[data-coding-app] > main");

/** The coding app's main area, found on the page (followed as the page changes); `null` while there is none. */
function useMainArea(): HTMLElement | null {
	const [main, setMain] = useState<HTMLElement | null>(find);
	useEffect(() => {
		const look = () => setMain((before) => (before?.isConnected === true ? before : find()));
		look();
		const observer = new MutationObserver(look);
		observer.observe(document.body, { childList: true, subtree: true });
		return () => observer.disconnect();
	}, []);
	return main;
}

/** The page (see the file's head) for `view`; a pick changes it through `onView`. */
export function ActivityPage({
	view,
	onView,
}: {
	readonly view: ActivityView;
	readonly onView: (view: ActivityView) => void;
}) {
	const { t, locale: chosen } = useMessages(messages);
	// No language chosen: the browser's.
	const locale = chosen ?? navigator.language;
	const { range, measure } = view;
	const { shown, gathering } = useActivity(range);
	const names = useNames();
	return (
		<div className={styles.page} data-amp-activity-measure={measure} data-amp-activity-range={range}>
			<header className={styles.head}>
				<h1 className={styles.title}>{t("activity")}</h1>
				<div className={styles.controls}>
					<Segments
						label={t("activityMeasure")}
						onPick={(next) => onView({ range, measure: next })}
						options={[
							{ value: "tokens", label: t("activityTokens") },
							{ value: "cost", label: t("activityCost") },
						]}
						value={measure}
					/>
					<Segments
						label={t("activityRange")}
						mono
						onPick={(next) => onView({ range: next, measure })}
						options={RANGES.map((days) => ({
							value: days,
							label: t("activityDays", days),
							title: t("activityDaysLong", days),
						}))}
						value={range}
					/>
				</div>
			</header>
			{gathering === null ? null : (
				<output className={styles.gathering} data-amp-activity-gathering="" title={t("activityGatheringTip")}>
					<span aria-hidden="true" className={styles.pulse} />
					{t("activityGathering", gathering.done, gathering.total)}
				</output>
			)}
			{shown.kind === "failed" ? (
				<p className={styles.note} role="alert">
					{t("activityFailed")} {shown.error}
				</p>
			) : (
				<>
					<ChartCard
						locale={locale}
						measure={measure}
						range={range}
						read={shown.kind === "ready" ? shown.read : undefined}
						now={shown.kind === "ready" ? shown.now : Date.now()}
					/>
					{shown.kind === "ready" ? (
						<Totals locale={locale} measure={measure} models={shown.read.models} names={names} range={range} />
					) : null}
				</>
			)}
		</div>
	);
}

/** A row of pressed buttons, one value of `options` pressed. */
function Segments<V extends string | number>({
	label,
	options,
	value,
	onPick,
	mono = false,
}: {
	readonly label: string;
	readonly options: readonly { readonly value: V; readonly label: string; readonly title?: string }[];
	readonly value: V;
	readonly onPick: (value: V) => void;
	readonly mono?: boolean;
}) {
	return (
		<fieldset aria-label={label} className={styles.segments} data-mono={mono ? "" : undefined}>
			{options.map((option) => (
				<button
					aria-label={option.title}
					aria-pressed={option.value === value}
					className={styles.segment}
					data-amp-activity-pick={option.value}
					key={option.value}
					onClick={() => onPick(option.value)}
					type="button"
				>
					{option.label}
				</button>
			))}
		</fieldset>
	);
}

/** A lane's height, in pixels, and the room above the first. */
const LANE = 17;
const TOP = 14;
/** The chart's least height: a quiet window still shows its days. */
const LEAST = 360;

/** The chart in its card: the days' header, the lanes, the tip. */
function ChartCard({
	read,
	now,
	range,
	measure,
	locale,
}: {
	readonly read: ActivityRead | undefined;
	readonly now: number;
	readonly range: Range;
	readonly measure: Measure;
	readonly locale: string;
}) {
	const { t } = useMessages(messages);
	const days = useMemo(() => daysOf(now, range, locale), [now, range, locale]);
	const chart = useMemo(() => (read === undefined ? undefined : chartOf(read, now, range)), [read, now, range]);
	const [hovered, setHovered] = useState<Lane["session"]>();
	const long = range >= 30;
	const height = Math.max(LEAST, TOP * 2 + (chart?.height ?? 0) * LANE);
	const lane = chart?.lanes.find(({ session }) => session === hovered);
	return (
		<div className={styles.card} data-amp-activity-chart="">
			<div
				className={styles.days}
				data-long={long ? "" : undefined}
				style={{ "--amp-days": range } as CSSProperties}
			>
				{days.map((day, index) => (
					<DayHead day={day} first={index === 0} key={day.start} long={long} />
				))}
			</div>
			<div className={styles.plot} style={{ blockSize: `${height}px` }}>
				<div aria-hidden="true" className={styles.grid} style={{ "--amp-days": range } as CSSProperties}>
					{days.map((day) => (
						<span data-week={long && day.weekStart ? "" : undefined} key={day.start} />
					))}
				</div>
				{chart === undefined ? (
					<p className={styles.empty}>{t("activityLoading")}</p>
				) : chart.lanes.length === 0 ? (
					<p className={styles.empty}>{t("activityNone", range)}</p>
				) : (
					// biome-ignore lint/a11y/useSemanticElements: an SVG has no list element; its groups are the sessions.
					<svg
						aria-label={t("activityChart", range)}
						className={styles.svg}
						height={height}
						role="list"
						width="100%"
					>
						{chart.lanes.map((each) => (
							<SessionLane
								chart={chart}
								hovered={hovered === each.session}
								key={each.session}
								lane={each}
								label={`${each.name}, ${spentText(each, locale, t)}, ${laneSpan(each, locale, t)}`}
								measure={measure}
								onHover={(on) =>
									setHovered((before) => (on ? each.session : before === each.session ? undefined : before))
								}
							/>
						))}
					</svg>
				)}
				{lane === undefined || chart === undefined ? null : (
					<SessionTip chart={chart} lane={lane} locale={locale} />
				)}
			</div>
		</div>
	);
}

/** A day's labels: the short windows' weekday and date, the long windows' month (where one starts) and week. */
function DayHead({ day, first, long }: { readonly day: Day; readonly first: boolean; readonly long: boolean }) {
	if (!long)
		return (
			<div className={styles.day}>
				<span className={styles.weekday}>{day.weekday}</span>
				<span className={styles.date}>{day.date}</span>
			</div>
		);
	return (
		<div className={styles.day} data-week={day.weekStart ? "" : undefined}>
			<span className={styles.month}>{day.month ?? (first ? "" : "\u00a0")}</span>
			<span className={styles.date}>{day.weekStart ? day.dayOfMonth : "\u00a0"}</span>
		</div>
	);
}

/** Where slot `slot` of `chart` is across the plot, in percent: its middle. */
const xOf = (chart: Chart, slot: number): number => ((slot + 0.5) / chart.slots) * 100;
const yOf = (lane: number): number => TOP + lane * LANE + LANE / 2;

/** One session's lane: its line, its dots; lit while under the pointer or the focus. */
function SessionLane({
	chart,
	lane,
	measure,
	hovered,
	label,
	onHover,
}: {
	readonly chart: Chart;
	readonly lane: Lane;
	readonly measure: Measure;
	readonly hovered: boolean;
	readonly label: string;
	readonly onHover: (on: boolean) => void;
}) {
	const y = yOf(lane.lane);
	const first = lane.dots[0]!;
	const last = lane.dots.at(-1)!;
	return (
		// biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole lint/a11y/useSemanticElements: an SVG group, a session of the chart's list, focusable for its tip.
		<g
			aria-label={label}
			className={styles.lane}
			data-amp-activity-session={lane.session}
			data-lit={hovered ? "" : undefined}
			onBlur={() => onHover(false)}
			onFocus={() => onHover(true)}
			onPointerEnter={() => onHover(true)}
			onPointerLeave={() => onHover(false)}
			role="listitem"
			tabIndex={0}
		>
			{first.slot === last.slot ? null : (
				<line
					className={styles.link}
					x1={`${xOf(chart, first.slot)}%`}
					x2={`${xOf(chart, last.slot)}%`}
					y1={y}
					y2={y}
				/>
			)}
			{/* Room for the pointer between the dots: the lane's whole span answers it. */}
			<line
				className={styles.hit}
				x1={`${xOf(chart, first.slot)}%`}
				x2={`${xOf(chart, last.slot)}%`}
				y1={y}
				y2={y}
			/>
			{lane.dots.map((dot) => (
				<circle
					className={styles.dot}
					cx={`${xOf(chart, dot.slot)}%`}
					cy={y}
					key={dot.slot}
					r={radiusOf(dot[measure], chart.most[measure])}
				/>
			))}
		</g>
	);
}

/** The page's words, as `useMessages` gives them. */
type Words = ReturnType<typeof useWords>;
const useWords = () => useMessages(messages).t;

/** What a session spent: `56M tokens · $3.15`. */
const spentText = (lane: Lane, locale: string, t: Words) =>
	t("activitySpent", tokensText(lane.tokens, locale), costText(lane.cost, locale));

/** When a session spent: `Oct 20 at 11 AM – Oct 21 at 12 PM`. */
const laneSpan = (lane: Lane, locale: string, t: Words) =>
	spanText(lane.from, lane.to, locale, {
		at: (day, hour) => t("activityAt", day, hour),
		span: (from, to) => t("activitySpan", from, to),
	});

/** The tip over a lit session: its name, what it spent, its span; beside its last dot, inside the plot. */
function SessionTip({ chart, lane, locale }: { readonly chart: Chart; readonly lane: Lane; readonly locale: string }) {
	const { t } = useMessages(messages);
	const last = lane.dots.at(-1)!;
	const x = xOf(chart, last.slot);
	// Past the plot's middle, the tip stands to the dot's left.
	const left = x > 60;
	const style = {
		insetBlockStart: `${yOf(lane.lane) + 12}px`,
		...(left ? { insetInlineEnd: `calc(${100 - x}% + 10px)` } : { insetInlineStart: `calc(${x}% + 10px)` }),
	} as CSSProperties;
	return (
		<div aria-hidden="true" className={styles.tip} data-amp-activity-tip="" style={style}>
			<strong className={styles.tipName}>{lane.name}</strong>
			<span>{spentText(lane, locale, t)}</span>
			<span className={styles.tipSpan}>{laneSpan(lane, locale, t)}</span>
		</div>
	);
}

/** The window's total, then by provider and by model. */
function Totals({
	models,
	measure,
	range,
	locale,
	names,
}: {
	readonly models: readonly ModelSpent[];
	readonly measure: Measure;
	readonly range: Range;
	readonly locale: string;
	readonly names: Names;
}) {
	const { t } = useMessages(messages);
	const totals = useMemo(() => totalsOf(models, measure), [models, measure]);
	const amount = (spent: number, precise: boolean) =>
		measure === "cost" ? costText(spent, locale) : tokensText(spent, locale, precise);
	const line = (spent: number) =>
		measure === "cost" ? costText(spent, locale) : t("activityTokenCount", amount(spent, true));
	return (
		<section className={styles.card} data-amp-activity-totals="">
			<h2 className={styles.total}>
				<span data-amp-activity-total="">
					{measure === "cost"
						? t("activityTotalCost", amount(totals.total, false))
						: t("activityTotalTokens", amount(totals.total, false))}
				</span>{" "}
				<span className={styles.since}>{t("activityInLast", range)}</span>
			</h2>
			{totals.total === 0 ? null : (
				<>
					<Group label={t("activityFrom")}>
						{totals.providers.map((each) => (
							<Fragment key={each.key}>
								<dt>{names.provider(each.provider)}</dt>
								<dd>{line(each.spent)}</dd>
							</Fragment>
						))}
					</Group>
					<Group label={t("activityModels")}>
						{totals.models.map((each) => (
							<Fragment key={each.key}>
								<dt>{names.model(each.provider, each.model ?? "")}</dt>
								<dd>{line(each.spent)}</dd>
							</Fragment>
						))}
					</Group>
				</>
			)}
		</section>
	);
}

/** A group of the totals: its label, then its lines in two columns. */
function Group({ label, children }: { readonly label: string; readonly children: ReactNode }) {
	return (
		<div className={styles.group}>
			<h3 className={styles.groupLabel}>{label}</h3>
			<dl className={styles.lines}>{children}</dl>
		</div>
	);
}

/** How the page names a provider and a model. */
type Names = {
	readonly provider: (provider: string) => string;
	readonly model: (provider: string, model: string) => string;
};

/**
 * The names of providers and models, from the accounts a new session at Pi may use: an answer's provider is pi-ai's
 * (`anthropic`), not the account, so a provider is named by its account where exactly one account is of its kind, else
 * by the kind ("Anthropic"); a model by its name where an account lists it, else its id. A tool's own usage is
 * "Tools", each by the tool's name.
 */
function useNames(): Names {
	const { t } = useMessages(messages);
	const preview = activityPreview();
	const models = useSessionModels(preview === undefined ? PI_WORKSPACE : undefined, "new");
	const rows = preview?.rows ?? (models.kind === "ready" ? models.rows : NO_ROWS);
	return useMemo(() => namesOf(rows, t("activityTools")), [rows, t]);
}

const NO_ROWS: readonly ProviderRows[] = [];

/** The names `rows` give (see `useNames`); a tool's provider is `tools`. */
export function namesOf(rows: readonly ProviderRows[], tools: string): Names {
	const kindName = (provider: string) =>
		BUILT_IN_PROVIDERS.find(({ providerType }) => providerType === provider)?.name ??
		(provider.length === 0 ? provider : provider[0]!.toUpperCase() + provider.slice(1));
	const accountsOf = (provider: string) => {
		const names = new Set([folded(kindName(provider)), folded(provider)]);
		return rows.filter((row) => names.has(folded(row.providerName)));
	};
	return {
		provider: (provider) => {
			if (provider === TOOLS_PROVIDER) return tools;
			const accounts = new Map(accountsOf(provider).map((row) => [row.provider, row.name]));
			return accounts.size === 1 ? [...accounts.values()][0]! : kindName(provider);
		},
		model: (provider, model) => {
			if (provider === TOOLS_PROVIDER) return model;
			for (const row of [...accountsOf(provider), ...rows]) {
				const found = row.models.find((info) => info.model === model);
				if (found !== undefined) return found.name;
			}
			return model;
		},
	};
}
