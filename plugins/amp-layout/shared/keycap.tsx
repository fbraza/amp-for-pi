// Amp's key caps: a key drawn as one small bordered cap per step, its keys side by side inside it (⌃ ⇧ X, ⇧ ⌘ K, Esc),
// as Amp's `kbd` (a ring, not a border, a faint shadow, the muted text in the extra-small size). A command with several
// keys shows each, "or" between them, as Amp's palette rows do (⌘N or ⌥↵). The keys are the ones in effect on this
// device, the person's first (`bindingsOf` over `Commands` and `KeyRules`), each written with `stepParts` as Pi writes
// it for people (on a Mac the modifiers' signs, ⌃⌥⇧⌘; elsewhere their names). A key that is no command's (the
// palette's Escape and copy, which its field takes) is written as Pi writes keys (`escape`, `mod+c`) and drawn the same
// way (`WrittenKey`). The one key cap of the plugin: whatever draws keys draws them with it.
import { type KeyStep, type KeySteps, parseKey } from "@earendil-works/pi-roam/v1";
import { useMessages, useRegistry } from "@earendil-works/pi-roam/v1/web";
import { appleDevice, bindingsOf, Commands, KeyRules, stepParts } from "@earendil-works/pi-roam/v1/web/kit";
import { Fragment, type ReactNode } from "react";
import styles from "../styles/keycap.module.css";
import { messages } from "./messages.ts";

/** One cap holding `keys` side by side (a step's modifiers and its key, or a word: Esc). */
export function KeyCap({ keys }: { readonly keys: readonly ReactNode[] }) {
	return (
		<kbd className={styles.cap} data-amp-keycap="">
			<span className={styles.keys}>
				{keys.map((key, at) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: a step's keys, fixed
					<span data-slot="kbd-key" key={at}>
						{key}
					</span>
				))}
			</span>
		</kbd>
	);
}

/** A key's steps as caps, one per step, on this device (`apple`). */
export function KeyCaps({ steps, apple }: { readonly steps: KeySteps; readonly apple: boolean }) {
	return (
		<span className={styles.steps}>
			{steps.map((step, at) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: the steps of one key, fixed
				<KeyCap key={at} keys={stepKeys(step, apple)} />
			))}
		</span>
	);
}

/** A step's keys as this device writes them: its modifiers in order, then its key. */
export function stepKeys(step: KeyStep, apple: boolean): readonly string[] {
	const { modifiers, key } = stepParts(step, apple);
	return [...modifiers, key];
}

/** A key written as Pi writes keys (`escape`, `mod+c`) as caps on this device; nothing for one that doesn't parse. */
export function WrittenKey({ text }: { readonly text: string }) {
	const parsed = parseKey(text);
	return parsed.kind === "key" ? <KeyCaps apple={appleDevice()} steps={parsed.steps} /> : null;
}

/** Every key in effect for `command` on this device, "or" between them; nothing without one. */
export function CommandKeys({ command }: { readonly command: string }) {
	const { t } = useMessages(messages);
	const apple = appleDevice();
	const declared = useRegistry(Commands);
	const rules = useRegistry(KeyRules);
	const keys = bindingsOf(declared, rules, apple).byCommand.get(command);
	if (keys === undefined || keys.length === 0) return null;
	return (
		<span className={styles.list} data-amp-command-keys={command}>
			{keys.map((key, at) => (
				<Fragment key={key.text}>
					{at === 0 ? null : <span className={styles.or}>{t("keysOr")}</span>}
					<KeyCaps apple={apple} steps={key.steps} />
				</Fragment>
			))}
		</span>
	);
}
