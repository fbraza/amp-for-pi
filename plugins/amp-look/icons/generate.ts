// Writes `look/icon-sheet.ts` from `map.ts` and the installed packages (`npm run icons`).
//
// Pi Roam's pages import their icons; a plugin can't swap those components. Each is an `<svg>` with one `<path>` that
// no other icon draws, so a rule finds it by the path's `d`, hides what it draws, and shows Lucide's icon as a mask
// filled with the text's colour: the same box, the same colour.
//
// The stylesheet is a script's text, not a `.css` file: a plugin's build reads every `url()` of a stylesheet as one of
// its files, and refuses the `data:` ones.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type Drawing, ELANOR_ICONS, PI_ROAM_ICONS } from "./map.ts";

/** The lines' width in Lucide's 24 units: Amp's, as the Amp layout plugin draws its own. */
const STROKE = 1.75;

export const SHEET = new URL("../look/icon-sheet.ts", import.meta.url);

const read = (path: string): string => readFileSync(new URL(`../../../node_modules/${path}`, import.meta.url), "utf8");

/** The `d` of the path Elanor's module `name` draws. */
function elanorPath(name: string): string {
	const source = read(`@earendil-works/elanor-icons-react/dist/${name}.js`);
	const path = /createIcon\("\w+", "[^"]+", "([^"]+)"\)/.exec(source)?.[1];
	if (path === undefined) throw new Error(`Elanor's ${name} is not drawn as expected`);
	return path;
}

/** Lucide's icon as a CSS `url()`. */
function lucide({ lucide: name, inset = 0, only, down = 0 }: Drawing): string {
	const source = read(`lucide-static/icons/${name}.svg`);
	const body = source.slice(source.indexOf(">", source.indexOf("<svg")) + 1, source.lastIndexOf("</svg>"));
	const shapes = body.match(/<[^>]+\/>/g)?.slice(0, only);
	if (shapes === undefined) throw new Error(`Lucide's ${name} draws nothing`);
	const size = 24 + 2 * inset;
	// The box grows round the icon, and the lines with it, so they are drawn as wide as the others'.
	const stroke = Number(((STROKE * size) / 24).toFixed(3));
	const svg =
		`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${-inset} ${-inset - down} ${size} ${size}' fill='none' stroke='#000' ` +
		`stroke-width='${stroke}' stroke-linecap='round' stroke-linejoin='round'>` +
		shapes.map((shape) => shape.replaceAll('"', "'").replace(/\s+/g, " ").replace(" />", "/>")).join("") +
		"</svg>";
	return `url("data:image/svg+xml,${svg.replaceAll("%", "%25").replaceAll("#", "%23").replaceAll("<", "%3C").replaceAll(">", "%3E")}")`;
}

/** The text of `look/icon-sheet.ts`. */
export function iconSheet(): string {
	const icons = [
		...Object.entries(ELANOR_ICONS).map(([name, drawn]) => ({
			name,
			path: elanorPath(name),
			drawing: typeof drawn === "string" ? { lucide: drawn } : drawn,
		})),
		...PI_ROAM_ICONS.map(({ name, file, path, ...drawing }) => {
			const found = path.exec(read(`@earendil-works/pi-roam/plugins/${file}`))?.[1];
			if (found === undefined) throw new Error(`Pi Roam's ${name} icon is no longer in ${file}`);
			return { name, path: found, drawing };
		}),
	];
	// Two names may draw one path (an arrow, a chevron): one rule, and they must agree on what stands for it.
	const rules = new Map<string, { readonly names: string[]; readonly mask: string }>();
	for (const { name, path, drawing } of icons) {
		const mask = lucide(drawing);
		const rule = rules.get(path);
		if (rule === undefined) rules.set(path, { names: [name], mask });
		else if (rule.mask === mask) rule.names.push(name);
		else throw new Error(`${rule.names.join(", ")} and ${name} draw one path, mapped to different icons`);
	}
	const written = [...rules].map(
		([path, { names, mask }]) => `	/* ${names.join(", ")} */
	html[data-amp-look~="icons"] svg:has(> path[d="${path}"]) {
		background: currentcolor content-box;
		fill: transparent;
		stroke: transparent;
		mask: ${mask} content-box center / contain no-repeat;
	}
`,
	);
	return `// Written by \`npm run icons\` (plugins/amp-look/icons/): don't edit. Lucide's icons in place of Pi Roam's.

export const ICON_SHEET = \`
/* Not in forced colors nor in print, which drop backgrounds: Pi's own icons stay there. */
@media screen and (forced-colors: none) {
${written.join("\n")}}
\`;
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(SHEET, iconSheet());
