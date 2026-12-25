// The Files view's toolbar, Amp's (`data-file-tree-actions`: `flex h-9 items-center gap-0.5 border-b border-border/70
// px-1.5`): New File and New Folder at its start, where the person may write on the machine (Use), off while no folder
// is picked among several roots (Amp's `canCreateHere`), then Upload File into the one root, left out among several
// (Amp's `canUpload`); Show or Hide Ignored Files at its end, only while a folder shown holds an ignored entry, and
// Collapse All, off while no folder is open.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { ChevronsDownUpIcon, EyeIcon, EyeOffIcon, NewFileIcon, NewFolderIcon, UploadIcon } from "../shared/icons.tsx";
import { messages } from "../shared/messages.ts";
import { Tool } from "../shared/tool.tsx";
import styles from "../styles/files.module.css";

/** What the toolbar does: writing (none without Use), the ignored entries' toggle (none: no ignored entry shown). */
export type ToolbarActions = {
	readonly write:
		| {
				/** None: no folder to make the entry in. */
				readonly here: boolean;
				readonly newFile: () => void;
				readonly newFolder: () => void;
				/** None among several roots: no Upload File. */
				readonly upload: (() => void) | undefined;
		  }
		| undefined;
	readonly ignored: { readonly shown: boolean; readonly toggle: () => void } | undefined;
	readonly collapse: { readonly can: boolean; readonly run: () => void };
};

/** The toolbar (see the file's head). */
export function FilesToolbar({ actions }: { readonly actions: ToolbarActions }) {
	const { t } = useMessages(messages);
	const { write, ignored, collapse } = actions;
	return (
		// biome-ignore lint/a11y/useSemanticElements: Amp's own markup, a named group of buttons; a fieldset is a form's.
		<div aria-label={t("filesActions")} className={styles.toolbar} data-amp-files-actions="" role="group">
			{write === undefined ? null : (
				<>
					<Tool
						data={{ "data-amp-files-tool": "new-file" }}
						disabled={!write.here}
						icon={NewFileIcon}
						label={t("newFile")}
						onClick={write.newFile}
						tip={t("newFileTip")}
					/>
					<Tool
						data={{ "data-amp-files-tool": "new-folder" }}
						disabled={!write.here}
						icon={NewFolderIcon}
						label={t("newFolder")}
						onClick={write.newFolder}
						tip={t("newFolderTip")}
					/>
					{write.upload === undefined ? null : (
						<Tool
							data={{ "data-amp-files-tool": "upload" }}
							icon={UploadIcon}
							label={t("uploadFile")}
							onClick={write.upload}
							tip={t("uploadFileTip")}
						/>
					)}
				</>
			)}
			<div className={styles.toolbarEnd}>
				{ignored === undefined ? null : (
					<Tool
						data={{ "data-amp-files-tool": ignored.shown ? "hide-ignored" : "show-ignored" }}
						icon={ignored.shown ? EyeOffIcon : EyeIcon}
						label={t(ignored.shown ? "hideIgnored" : "showIgnored")}
						onClick={ignored.toggle}
						tip={t(ignored.shown ? "hideIgnoredTip" : "showIgnoredTip")}
					/>
				)}
				<Tool
					data={{ "data-amp-files-tool": "collapse-all" }}
					disabled={!collapse.can}
					icon={ChevronsDownUpIcon}
					label={t("collapseAll")}
					onClick={collapse.run}
					tip={t("collapseAllTip")}
				/>
			</div>
		</div>
	);
}
