// Select all in a view, as Pi's pane grid has it (its `SelectAllCommand`, private): Pi's layout's command
// (`pi.layout.select-all`, `mod+a`), handled in the view's own scope while the view holds a selectable region
// (`data-selectable`, followed as its content changes) and the focus is in no text field (a field's `mod+a` selects its
// own text); a pick selects the region around the focus, else the view's first. A view without one handles nothing,
// and the browser selects as it does.
import { type Command, useCommand } from "@earendil-works/pi-roam/v1/web";
import { isTextField } from "@earendil-works/pi-roam/v1/web/kit";
import { type RefObject, useEffect, useState } from "react";
import { messages } from "../shared/messages.ts";

/** Pi's layout's Select all, declared by the layout plugin. */
const SelectAllCommand: Command = { id: "pi.layout.select-all", title: messages.message("selectAll") };

/** A selectable region's marker. */
const REGION = "[data-selectable]";

/** Select all for the view whose own element is `view` (see the file's head). */
export function SelectAll({ view }: { readonly view: RefObject<HTMLElement | null> }) {
	const [selectable, setSelectable] = useState(false);
	const [inField, setInField] = useState(false);
	useEffect(() => {
		const element = view.current;
		if (element === null) return;
		const check = () => setSelectable(element.querySelector(REGION) !== null);
		check();
		const observer = new MutationObserver(check);
		observer.observe(element, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data-selectable"],
		});
		return () => observer.disconnect();
	}, [view]);
	useEffect(() => {
		const moved = () => setInField(isTextField(document.activeElement));
		document.addEventListener("focusin", moved);
		document.addEventListener("focusout", moved);
		// Read once the listeners are there: a field the view focused as it mounted did so before them.
		moved();
		return () => {
			document.removeEventListener("focusin", moved);
			document.removeEventListener("focusout", moved);
		};
	}, []);
	useCommand(
		SelectAllCommand,
		selectable && !inField
			? () => {
					const region = document.activeElement?.closest(REGION) ?? view.current?.querySelector(REGION);
					if (region !== null && region !== undefined) getSelection()?.selectAllChildren(region);
				}
			: undefined,
	);
	return null;
}
