import { Setting } from "obsidian";
import { runAction } from "@/components/notify";
import type { WorkspaceSummary } from "../data/workspace-store";
import type { WorkspaceId } from "../domain/identity";
import type { OpenWorkspace } from "../use-cases/open-workspace";

export interface WorkspaceSectionProps {
	workspace: OpenWorkspace | null;
	// waarom de bewaarde werkruimte niet geopend kon worden
	error: string | null;
	workspaces: readonly WorkspaceSummary[];
	// vooraf ingevuld bij Nieuwe werkruimte: de naam van de vault
	suggestedWorkspaceName: string;
	join(workspaceId: WorkspaceId, memberName: string): Promise<void>;
	create(workspaceName: string, memberName: string): Promise<void>;
	leave(): Promise<void>;
}

export function renderWorkspaceSection(containerEl: HTMLElement, props: WorkspaceSectionProps): void {
	new Setting(containerEl).setName("Werkruimte").setHeading();

	if (props.workspace) {
		const { workspaceName, memberName, memberColor } = props.workspace;
		new Setting(containerEl)
			.setName(workspaceName)
			.setDesc(createFragment((frag) => {
				frag.appendText("Jij bent ");
				frag.createSpan({ text: memberName, cls: "vault-sync-member", attr: { style: `color: ${memberColor}` } });
			}))
			.addButton((button) => button.setButtonText("Andere werkruimte").onClick(() => runAction(props.leave)));
		return;
	}

	if (props.error) containerEl.createEl("p", { text: props.error, cls: "setting-item-description mod-warning" });

	let memberName = "";
	new Setting(containerEl)
		.setName("Jouw naam")
		.setDesc("Zo zien collega's je.")
		.addText((text) => text.onChange((value) => (memberName = value)));

	const first = props.workspaces[0];
	if (first) {
		let selected: WorkspaceId = first.id;
		new Setting(containerEl)
			.setName("Meedoen")
			.addDropdown((dropdown) => {
				for (const workspace of props.workspaces) dropdown.addOption(workspace.id, workspace.name);
				dropdown.setValue(selected).onChange((value) => (selected = value as WorkspaceId));
			})
			.addButton((button) =>
				button
					.setButtonText("Meedoen")
					.setCta()
					.onClick(() => runAction(() => props.join(selected, memberName))),
			);
	}

	let workspaceName = props.suggestedWorkspaceName;
	new Setting(containerEl)
		.setName("Nieuwe werkruimte")
		.addText((text) =>
			text
				.setPlaceholder("Naam")
				.setValue(workspaceName)
				.onChange((value) => (workspaceName = value)),
		)
		.addButton((button) => {
			button.setButtonText("Maken").onClick(() => runAction(() => props.create(workspaceName, memberName)));
			if (!first) button.setCta();
		});
}
