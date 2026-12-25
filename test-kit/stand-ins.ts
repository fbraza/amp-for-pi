// Stand-ins of other plugins' objects for the layout's page tests (`pageStandIns`' `serve`): the files plugin's
// `Files`, every member refused but the ones a test gives, for any place and machine, admitted with the reach it says.

import { allow, type Context, constant, type JsonValue } from "@earendil-works/pi-roam/v1";
import { Files, type FilesReach } from "@earendil-works/pi-roam/v1/files";
import type { StandIn } from "@earendil-works/pi-roam/v1/testing/page";

/**
 * What `entry` asked: the object's params, and the page's answers (`calls.answer`, logged), as a stand-in gets them.
 */
export type FilesAsked = {
	readonly params: Readonly<Record<string, JsonValue>>;
	readonly calls: Parameters<StandIn["serve"]>[1];
};

/**
 * `Files` reached with `reach` (left out: Use), its home `home` (left out: failed), answering `entry` as the test says;
 * every other member refused.
 */
export function filesStandIn({
	reach = { kind: "use" },
	home = { kind: "failed", details: "not served" },
	entry,
}: {
	readonly reach?: FilesReach;
	readonly home?: unknown;
	readonly entry: (
		args: { readonly folder: string; readonly name: string },
		context: Context,
		asked: FilesAsked,
	) => unknown;
}): StandIn {
	return {
		serve: (host, calls) => {
			const refused = () => Promise.reject(new Error("not served"));
			host.serve(
				Files,
				(params) => ({
					home: constant(home as never),
					access: constant(reach),
					refresh: refused,
					folder: refused,
					makeFolder: refused,
					nearestFolder: refused,
					info: refused,
					search: refused,
					complete: refused,
					read: refused,
					download: refused,
					page: refused,
					upload: refused,
					attach: refused,
					entry: async (args, context) => (await entry(args, context, { params, calls })) as never,
				}),
				{ admit: () => constant(allow({ access: reach.kind })) },
			);
		},
	};
}
