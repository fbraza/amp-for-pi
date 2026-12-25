// The Activity page's numbers and times as Amp writes them (pure, tested alone): tokens short (`56M`, `3.31B`) or
// precise (`332.26M`, `655k`, `893`), dollars (`$3.15`, under a cent `<$0.01`), and a session's span by the hour
// (`Oct 20 at 11 AM – Oct 21 at 12 PM`, one day's `Oct 20 at 11 AM – 2 PM`).

const UNITS = [
	{ size: 1e12, unit: "T" },
	{ size: 1e9, unit: "B" },
	{ size: 1e6, unit: "M" },
	{ size: 1e3, unit: "k" },
] as const;

/**
 * `count` tokens in `locale`: `precise`, millions and up with two decimals and thousands with none (the totals' lines);
 * else three figures at most (the chart's tips, the heading).
 */
export function tokensText(count: number, locale: string, precise = false): string {
	const value = Math.max(0, count);
	const found = UNITS.find(({ size }) => value >= size * (precise ? 1 : 0.9995));
	if (found === undefined) return Math.round(value).toLocaleString(locale);
	const scaled = value / found.size;
	const digits = precise ? (found.unit === "k" ? 0 : 2) : scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
	const text = scaled.toLocaleString(locale, {
		maximumFractionDigits: digits,
		minimumFractionDigits: precise ? digits : 0,
	});
	return `${text}${found.unit}`;
}

/** `dollars` in `locale`: two decimals; a spend under a cent `<$0.01`, none `$0.00`. */
export function costText(dollars: number, locale: string): string {
	const money = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", minimumFractionDigits: 2 });
	if (dollars > 0 && dollars < 0.005) return `<${money.format(0.01)}`;
	return money.format(Math.max(0, dollars));
}

/** How a span's ends are joined: `at` a day and an hour (`Oct 20 at 11 AM`), the span's two ends. */
export type SpanWords = {
	readonly at: (day: string, hour: string) => string;
	readonly span: (from: string, to: string) => string;
};

const HOUR = 60 * 60 * 1000;

/** The span from the hour starting at `from` to the end of the hour starting at `to`, in `locale` and the page's
 * time. */
export function spanText(from: number, to: number, locale: string, words: SpanWords): string {
	const day = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
	const hour = new Intl.DateTimeFormat(locale, { hour: "numeric" });
	const start = new Date(from);
	const end = new Date(to + HOUR);
	const startText = words.at(day.format(start), hour.format(start));
	// Ending at midnight, it ends with its last hour's day.
	const endDay = new Date(to);
	const sameDay = endDay.toDateString() === start.toDateString();
	const endText = sameDay ? hour.format(end) : words.at(day.format(endDay), hour.format(end));
	return words.span(startText, endText);
}
