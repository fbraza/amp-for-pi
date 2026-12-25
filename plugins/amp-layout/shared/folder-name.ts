// How a folder is named where the layout shows one: by its last part, as Amp names a directory (Pi's `lastName`, either
// system's spelling), the whole path where it has none (a root).
import { lastName } from "@earendil-works/pi-roam/v1";

/** A folder's last part (`/work/AGENTS_STUFF/` → `AGENTS_STUFF`); none for a root. */
export function folderName(folder: string): string | undefined {
	return lastName(folder) || undefined;
}

/** A folder's name as shown: its last part, else (a root) the path itself. */
export function folderLabel(folder: string): string {
	return folderName(folder) ?? folder;
}
