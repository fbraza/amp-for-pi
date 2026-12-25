// What the Files view writes to a machine, through the files plugin's `Files` as the person holds it (Use on the
// machine: Read refuses each call with Pi's words): uploads from the device (`useUploads`), a new folder
// (`Files.makeFolder`) and a new file (an empty upload, as `Files` has no other way to make one). An upload whose name
// is there already asks first (Replace or Cancel), as Pi's Files pane does; each upload is a row under its folder until
// it landed (the server reads the folder again then). The bytes go as Pi's own engine sends them (`Files.upload`'s
// single-use address, the whole file `PUT` with `XMLHttpRequest` for its progress and abort; Pi keeps `send.ts`
// private). The view's end cancels every upload under way: nothing would show it.

import { appendedPath, BACKGROUND_CONTEXT, type Context, withAbortSignal } from "@earendil-works/pi-roam/v1";
import type { Files } from "@earendil-works/pi-roam/v1/files";
import { type PlainAccess, useErrorText, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { messages } from "../shared/messages.ts";

/** The machine's files as the person holds them. */
export type FilesAccess = PlainAccess<typeof Files>;

/** The route's answer for a file that landed. */
const LANDED = 200;

/** Why an upload failed: the route refused it, no answer came, or a call's words. */
export type UploadFailure =
	| { readonly kind: "refused" }
	| { readonly kind: "unanswered" }
	| { readonly kind: "words"; readonly text: string };

/** How one upload stands: its name checked, asking about the name there, sending, failed. */
export type UploadState =
	| { readonly kind: "checking" }
	| { readonly kind: "asking" }
	| { readonly kind: "sending"; readonly sent: number }
	| { readonly kind: "failed"; readonly why: UploadFailure };

/** One upload under way: its folder, its name and size; the same object while it is under way. */
export type Upload = {
	readonly id: number;
	readonly folder: string;
	readonly name: string;
	readonly size: number;
};

/** The view's uploads. */
export type Uploads = {
	/** The uploads under way, in the order picked: one array while none starts or ends (a byte sent changes `states`). */
	readonly uploads: readonly Upload[];
	/** How each upload stands, by id. */
	readonly states: ReadonlyMap<number, UploadState>;
	/** Uploads `picked` into folder `folder`. */
	start(picked: readonly File[], folder: string): void;
	/** Sends an upload asking about its name, replacing the file there. */
	replace(id: number): void;
	/** Ends an upload at any step, or dismisses a failed one: nothing of it lands. */
	cancel(id: number): void;
};

/** One upload's file, folder and abort (Cancel). */
type Job = { readonly file: File; readonly folder: string; readonly abort: AbortController };

/**
 * The uploads into machine `files` (see the file's head); none starts without `files`. Its functions stay the same
 * while `files` does, so a byte sent renders only what reads `states`.
 */
export function useUploads(files: FilesAccess | undefined, put: PutFile = putFile): Uploads {
	const errorText = useErrorText();
	const [uploads, setUploads] = useState<readonly Upload[]>([]);
	const [states, setStates] = useState<ReadonlyMap<number, UploadState>>(NO_STATES);
	const jobs = useRef(new Map<number, Job>());
	const next = useRef(0);
	useEffect(() => {
		const all = jobs.current;
		return () => {
			for (const job of all.values()) job.abort.abort();
		};
	}, []);
	const update = useCallback((id: number, state: UploadState | undefined) => {
		if (state !== undefined) {
			setStates((now) => (now.has(id) ? new Map(now).set(id, state) : now));
			return;
		}
		jobs.current.delete(id);
		setUploads((shown) => shown.filter((upload) => upload.id !== id));
		setStates((now) => {
			const left = new Map(now);
			left.delete(id);
			return left;
		});
	}, []);
	const failed = useCallback(
		(id: number, error: unknown) => update(id, { kind: "failed", why: { kind: "words", text: errorText(error) } }),
		[update, errorText],
	);
	const send = useCallback(
		async (id: number, { file, folder, abort }: Job) => {
			if (files === undefined) return;
			const { signal } = abort;
			update(id, { kind: "sending", sent: 0 });
			try {
				const progress = (sent: number) => update(id, { kind: "sending", sent });
				const status = await sendFile(files, folder, file, progress, signal, put);
				if (signal.aborted) return;
				if (status === LANDED) update(id, undefined);
				else update(id, { kind: "failed", why: { kind: status === 403 ? "refused" : "unanswered" } });
			} catch (error) {
				if (!signal.aborted) failed(id, error);
			}
		},
		[files, update, failed, put],
	);
	const start = useCallback(
		(picked: readonly File[], folder: string) => {
			if (files === undefined) return;
			for (const file of picked) {
				const id = next.current++;
				const job: Job = { file, folder, abort: new AbortController() };
				jobs.current.set(id, job);
				setUploads((shown) => [...shown, { id, folder, name: file.name, size: file.size }]);
				setStates((now) => new Map(now).set(id, CHECKING));
				void (async () => {
					try {
						const found = await files.entry(
							{ folder, name: file.name },
							withAbortSignal(job.abort.signal, BACKGROUND_CONTEXT),
						);
						if (job.abort.signal.aborted) return;
						if (found.kind === "absent") await send(id, job);
						else update(id, { kind: "asking" });
					} catch (error) {
						if (!job.abort.signal.aborted) failed(id, error);
					}
				})();
			}
		},
		[files, send, update, failed],
	);
	const replace = useCallback(
		(id: number) => {
			const job = jobs.current.get(id);
			if (job !== undefined) void send(id, job);
		},
		[send],
	);
	const cancel = useCallback(
		(id: number) => {
			jobs.current.get(id)?.abort.abort();
			update(id, undefined);
		},
		[update],
	);
	return useMemo(() => ({ uploads, states, start, replace, cancel }), [uploads, states, start, replace, cancel]);
}

/** No upload's state. */
const NO_STATES: ReadonlyMap<number, UploadState> = new Map();

const CHECKING: UploadState = { kind: "checking" };

/**
 * Sends `file` to upload address `url`, `onProgress` told the bytes sent; the route's status once it answered
 * (`LANDED`, 403 refused, 0 no answer). Rejects once `signal` aborts it. The seam a test (or another engine) plugs in
 * at.
 */
export type PutFile = (
	url: string,
	file: File,
	onProgress: (sent: number) => void,
	signal: AbortSignal,
) => Promise<number>;

/** The whole file `PUT` with `XMLHttpRequest`, for its upload progress and abort (Pi's `putFile`). */
export const putFile: PutFile = (url, file, onProgress, signal) => {
	signal.throwIfAborted();
	return new Promise<number>((resolve, reject) => {
		const request = new XMLHttpRequest();
		request.upload.onprogress = (event) => onProgress(event.loaded);
		request.onload = () => resolve(request.status);
		request.onerror = () => resolve(0);
		request.onabort = () => (signal.aborted ? reject(signal.reason) : resolve(0));
		signal.addEventListener("abort", () => request.abort(), { once: true });
		request.open("PUT", url);
		request.send(file);
	});
};

/** Sends `file` to land as its name in `folder` through `put`: `Files.upload`'s single-use address, then the bytes. */
async function sendFile(
	files: FilesAccess,
	folder: string,
	file: File,
	onProgress: (sent: number) => void,
	signal: AbortSignal,
	put: PutFile,
): Promise<number> {
	const { url } = await files.upload({ folder, name: file.name }, withAbortSignal(signal, BACKGROUND_CONTEXT));
	signal.throwIfAborted();
	return await put(url, file, onProgress, signal);
}

/** What a new entry's making answers: made at its path, or why not. */
export type Made =
	| { readonly kind: "made"; readonly path: string }
	| { readonly kind: "taken" }
	| { readonly kind: "failed"; readonly why: UploadFailure };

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
	put: PutFile = putFile,
): Promise<Made> {
	const path = appendedPath(folder, name);
	if (path === undefined) return { kind: "failed", why: { kind: "words", text: name } };
	try {
		const found = await files.entry({ folder, name }, context);
		if (found.kind === "present") return { kind: "taken" };
		if (type === "directory") return { kind: "made", path: await files.makeFolder({ path }, context) };
		const status = await sendFile(files, folder, new File([], name), () => {}, new AbortController().signal, put);
		if (status === LANDED) return { kind: "made", path };
		return { kind: "failed", why: { kind: status === 403 ? "refused" : "unanswered" } };
	} catch (error) {
		return { kind: "failed", why: { kind: "words", text: errorText(error) } };
	}
}

/** An upload's or a new entry's failure in the reader's words. */
export function useFailureWords(): (why: UploadFailure) => string {
	const { t } = useMessages(messages);
	return useCallback(
		(why: UploadFailure) =>
			why.kind === "refused" ? t("uploadRefused") : why.kind === "unanswered" ? t("uploadFailed") : why.text,
		[t],
	);
}
