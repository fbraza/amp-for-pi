// Pi's file mention, which a Files row puts on a drag (`mentionPart`, `dragMentions`): dropped on a conversation's view
// it goes into the composer as the file's chip. The files plugin keeps its `FileMention` private, so this is a copy of
// its declaration (`plugins/files/file-mention.ts`), by its name `pi.files.file`: a mention type's subject is a stored
// format that only ever grows by optional fields (`defineMentionType`), so the copy stays valid.

import { obj, PLACED_PATH_PATTERN, str } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { defineMentionType } from "@earendil-works/pi-roam/v1/mentions";

/** A file or a folder on a machine, by its full path as the machine spells it (Pi's `FileSubject`). */
export const FileMention = defineMentionType(
	"pi.files.file",
	obj({
		machine: str<MachineId>({ min: 1, max: 200, pattern: "^(?!\\.\\.?$)[^/\\\\?#%\\s]+$" }),
		path: str({ min: 1, max: 4096, pattern: PLACED_PATH_PATTERN }),
	}),
);
