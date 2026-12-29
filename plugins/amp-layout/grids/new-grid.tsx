// "New grid", at the top of the grid projects: a menu of the projects at the root, then the coding app's add sheet
// there, opened on the grid's make step (a grid asks nothing: it is made, and opens). "New project…" makes one first.
import { Button } from "@earendil-works/elanor-react";
import type { KindName, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { AddIcon, AddThing, Menu, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { HeldLevel, RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useState } from "react";
import { GRID_KIND } from "../contract.ts";
import { messages } from "../shared/messages.ts";

type Making = { readonly workspace: WorkspaceId; readonly kind: KindName };

export function NewGrid({ model }: { readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const [making, setMaking] = useState<Making>();
	const done = () => setMaking(undefined);
	return (
		<>
			<Menu.Root>
				<Menu.Trigger
					render={<Button data-amp-new-grid="" hierarchy="tertiary" iconStart={<AddIcon />} type="button" />}
				>
					{t("newGrid")}
				</Menu.Trigger>
				<Menu.Portal>
					<Menu.Positioner align="start" sideOffset={4}>
						<Menu.Popup>
							<Projects model={model} onPick={(workspace) => setMaking({ workspace, kind: GRID_KIND })} />
							<Menu.Item
								closeOnClick
								icon={<AddIcon />}
								onClick={() => setMaking({ workspace: model.root, kind: Project.name })}
							>
								{t("newGridProject")}
							</Menu.Item>
						</Menu.Popup>
					</Menu.Positioner>
				</Menu.Portal>
			</Menu.Root>
			{making === undefined ? null : (
				<AddThing
					key={`${making.workspace} ${making.kind}`}
					onAdded={done}
					onClose={done}
					opens
					start={{ kind: making.kind }}
					workspace={making.workspace}
				/>
			)}
		</>
	);
}

/** The projects at the root, read while the menu is open. */
function Projects({ model, onPick }: { readonly model: RailModel; readonly onPick: (project: WorkspaceId) => void }) {
	const level = model.source.useLevel(model.root, model.rootPath);
	if (level.kind !== "ready") return null;
	return <Picks held={level.value} model={model} onPick={onPick} />;
}

function Picks({
	held,
	model,
	onPick,
}: {
	readonly held: HeldLevel;
	readonly model: RailModel;
	readonly onPick: (project: WorkspaceId) => void;
}) {
	const { t } = useMessages(messages);
	const projects = model.level(held).places;
	if (projects.length === 0) return null;
	return (
		<Menu.Group>
			<Menu.GroupLabel>{t("newGridIn")}</Menu.GroupLabel>
			{projects.map((row) => (
				<Pick key={row.workspace} model={model} onPick={onPick} project={row.workspace} />
			))}
		</Menu.Group>
	);
}

function Pick({
	project,
	model,
	onPick,
}: {
	readonly project: WorkspaceId;
	readonly model: RailModel;
	readonly onPick: (project: WorkspaceId) => void;
}) {
	// The project's name as the tree shows it.
	const name = model.source.useName(project);
	return (
		<Menu.Item closeOnClick data-amp-new-grid-in={project} onClick={() => onPick(project)}>
			{name.kind === "ready" ? name.value : ""}
		</Menu.Item>
	);
}
