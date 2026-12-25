// What the Files view writes to a machine, through the files plugin's `Files` as the person holds it (Use on the
// machine: Read refuses each call with Pi's words): uploads from the device (`useUploads`), a new folder
// (`Files.makeFolder`) and a new file (an empty upload, as `Files` has no other way to make one). An upload whose name is
// there already asks first (Replace or Cancel), as Pi's Files pane does; each upload is a row under its folder until it
// landed (the server reads the folder again then). The bytes go as Pi's own engine sends them (`Files.upload`'s
// single-use address, the whole file `PUT` with `XMLHttpRequest` for its progress and abort; Pi keeps `send.ts`
// private). The view's end cancels every upload under way: nothing would show it.

import { appendedPath, BACKGROUND_CONTEXT, type Context, withAbortSignal } from "@earendil-works/pi-roam/v1";
import type { Files } from "@earendil-works/pi-roam/v1/files";
import { type PlainAccess, useErrorText } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** The machine's files as the person holds them. */
export type FilesAccess = PlainAccess<typeof Files>;

/** The route's answer for a file that landed. */
const LANDED = 200;

/** How one upload stands: its name checked, asking about the name there, sending, failed (its words or a refusal). */
export type UploadState =
	| { readonly kind: "checking" }
	| { readonly kind: "asking" }
	| { readonly kind: "sending"; readonly sent: number }
	| { readonly kind: "failed"; readonly error: string | "refused" | "failed" };

/** One upload under way: its folder, its name and size, how it stands. */
export type Upload = {
	readonly id: number;
	readonly folder: string;
	readonly name: string;
	readonly size: number;
	readonly state: UploadState;
};

/** The view's uploads. */
export type Uploads = {
	readonly uploads: readonly Upload[];
	/** Uploads `picked` into folder `folder`. */
	start(picked: readonly File[], folder: string): void;
	/** Sends an upload asking about its name, replacing the file there. */
	replace(id: number): void;
	/** Ends an upload at any step, or dismisses a failed one: nothing of it lands. */
	cancel(id: number): void;
};

/** The uploads into machine `files` (see the file's head); none starts without `files`. */
export function useUploads(files: FilesAccess | undefined): Uploads {
	const errorText = useErrorText();
	const [uploads, setUploads] = useState<readonly Upload[]>([]);
	const jobs = useRef(new Map<number, { readonly file: File; readonly abort: AbortController }>());
	const next = useRef(0);
	useEffect(() => {
		const all = jobs.current;
		return () => {
			for (const job of all.values()) job.abort.abort();
		};
	}, []);
	const update = useCallback((id: number, state: UploadState | undefined) => {
		if (state === undefined) jobs.current.delete(id);
		setUploads((shown) =>
			state === undefined
				? shown.filter((upload) => upload.id !== id)
				: shown.map((upload) => (upload.id === id ? { ...upload, state } : upload)),
		);
	}, []);
	const send = useCallback(
		async (id: number, folder: string, file: File, signal: AbortSignal) => {
			if (files === undefined) return;
			update(id, { kind: "sending", sent: 0 });
			try {
				const status = await sendFile(files, folder, file, (sent) => update(id, { kind: "sending", sent }), signal);
				if (signal.aborted) return;
				update(
					id,
					status === LANDED ? undefined : { kind: "failed", error: status === 403 ? "refused" : "failed" },
				);
			} catch (error) {
				if (!signal.aborted) update(id, { kind: "failed", error: errorText(error) });
			}
		},
		[files, update, errorText],
	);
	const start = useCallback(
		(picked: readonly File[], folder: string) => {
			if (files === undefined) return;
			for (const file of picked) {
				const id = next.current++;
				const abort = new AbortController();
				jobs.current.set(id, { file, abort });
				setUploads((shown) => [...shown, { id, folder, name: file.name, size: file.size, state: CHECKING }]);
				void (async () => {
					try {
						const found = await files.entry(
							{ folder, name: file.name },
							withAbortSignal(abort.signal, BACKGROUND_CONTEXT),
						);
						if (abort.signal.aborted) return;
						if (found.kind === "absent") await send(id, folder, file, abort.signal);
						else update(id, { kind: "asking" });
					} catch (error) {
						if (!abort.signal.aborted) update(id, { kind: "failed", error: errorText(error) });
					}
				})();
			}
		},
		[files, send, update, errorText],
	);
	const replace = useCallback(
		(id: number) => {
			const job = jobs.current.get(id);
			const upload = uploads.find((each) => each.id === id);
			if (job !== undefined && upload !== undefined) void send(id, upload.folder, job.file, job.abort.signal);
		},
		[send, uploads],
	);
	const cancel = useCallback(
		(id: number) => {
			jobs.current.get(id)?.abort.abort();
			update(id, undefined);
		},
		[update],
	);
	return useMemo(() => ({ uploads, start, replace, cancel }), [uploads, start, replace, cancel]);
}

const CHECKING: UploadState = { kind: "checking" };

/**
 * Sends `file` to land as its name in `folder`, `onProgress` told the bytes sent; the route's status once it answered
 * (`LANDED`, 403 refused, 0 no answer). Rejects with the call's error when no address is had, and once `signal` aborts.
 */
async function sendFile(
	files: FilesAccess,
	folder: string,
	file: File,
	onProgress: (sent: number) => void,
	signal: AbortSignal,
): Promise<number> {
	const { url } = await files.upload({ folder, name: file.name }, withAbortSignal(signal, BACKGROUND_CONTEXT));
	signal.throwIfAborted();
	return await new Promise<number>((resolve, reject) => {
		const request = new XMLHttpRequest();
		request.upload.onprogress = (event) => onProgress(event.loaded);
		request.onload = () => resolve(request.status);
		request.onerror = () => resolve(0);
		request.onabort = () => (signal.aborted ? reject(signal.reason) : resolve(0));
		signal.addEventListener("abort", () => request.abort(), { once: true });
		request.open("PUT", url);
		request.send(file);
	});
}

/** What a new entry's making answers: made at its path, or why not. */
export type Made =
	| { readonly kind: "made"; readonly path: string }
	| { readonly kind: "taken" }
	| { readonly kind: "failed"; readonly error: string };

/**
 * Makes `name` in `folder`: a folder (`Files.makeFolder`), or an empty file (an upload of no bytes); refused as taken
 * where an entry of that name is there already (a new file never replaces one).
 */
export async function makeEntry(
	files: FilesAccess,
	folder: string,
	name: string,
	type: "file" | "directory",
	errorText: (error: unknown) => string,
	context: Context,
): Promise<Made> {
	const path = appendedPath(folder, name);
	if (path === undefined) return { kind: "failed", error: name };
	try {
		const found = await files.entry({ folder, name }, context);
		if (found.kind === "present") return { kind: "taken" };
		if (type === "directory") return { kind: "made", path: await files.makeFolder({ path }, context) };
		const status = await sendFile(files, folder, new File([], name), () => {}, new AbortController().signal);
		return status === LANDED ? { kind: "made", path } : { kind: "failed", error: String(status) };
	} catch (error) {
		return { kind: "failed", error: errorText(error) };
	}
}
