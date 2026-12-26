// Lucide's icons on a real page: each icon Pi Roam offers is found by its path once bundled, and Pi's own is back with
// the switch off.
import assert from "node:assert/strict";
import { beforeEach, it } from "node:test";
import { type ComponentPage, componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import * as web from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import type { ComponentType } from "react";
import { setPreference } from "../../../test-kit/page.ts";
import { SWITCHES } from "../look/preferences.ts";

/** Elanor's icons among what a plugin's page imports: their components carry their names. */
const ICONS = Object.entries(web as Record<string, unknown>).filter(
	([name, value]) => (value as { displayName?: string }).displayName === name && name.endsWith("Icon"),
) as [string, ComponentType][];

let page: ComponentPage;

beforeEach(async () => {
	page = await componentPage();
	page.render(
		<main>
			{ICONS.map(([name, Icon]) => (
				<span data-icon={name} key={name}>
					<Icon />
				</span>
			))}
		</main>,
	);
	await page.loaded();
});

/** The names whose icon is drawn with a mask of its own. */
const masked = (): string[] =>
	ICONS.map(([name]) => name).filter((name) => {
		const icon = document.querySelector(`[data-icon="${name}"] > svg`);
		return icon !== null && getComputedStyle(icon).maskImage.startsWith('url("data:image/svg+xml,');
	});

it("shows Lucide's icon for every one of Pi's, until the person turns the icons off", async () => {
	assert.ok(ICONS.length > 90, `${ICONS.length} icons found`);
	await waitFor(() => assert.equal(masked().length, ICONS.length, "every icon masked"));
	// The page's content policy lets the drawing load: a mask that doesn't would leave the icon blank.
	const drawing = new Image();
	const mask = getComputedStyle(document.querySelector("[data-icon] > svg") as Element).maskImage;
	drawing.src = mask.slice('url("'.length, -'")'.length).replaceAll('\\"', '"');
	await drawing.decode();
	await setPreference(page, SWITCHES.icons, "off");
	await waitFor(() => assert.equal(masked().length, 0));
	assert.deepEqual(page.errors, []);
});
