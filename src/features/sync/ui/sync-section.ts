import { Setting } from "obsidian";
import { runAction } from "@/components/notify";
import type { SyncStatus } from "../use-cases/sync-controller";

export interface SyncSectionProps {
	enabled: boolean;
	status: SyncStatus | null;
	setEnabled(enabled: boolean): Promise<void>;
	syncNow(): Promise<void>;
	confirmDeletes(): Promise<void>;
}

export function syncStatusText(status: SyncStatus): { text: string; isError: boolean } {
	switch (status.kind) {
		case "starting":
			return { text: "Bezig met de eerste ronde...", isError: false };
		case "synced": {
			const time = status.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
			return { text: `Gesynct om ${time}`, isError: false };
		}
		case "held":
			return { text: `${status.count} verwijderingen wachten op bevestiging`, isError: true };
		case "stopped":
			return { text: status.reason, isError: true };
		case "error":
			return { text: `Sync mislukt: ${status.message}`, isError: true };
	}
}

export function renderSyncSection(containerEl: HTMLElement, props: SyncSectionProps): void {
	new Setting(containerEl).setName("Sync").setHeading();

	new Setting(containerEl)
		.setName("Synchroniseren op dit apparaat")
		.setDesc("Houdt deze vault gelijk met de werkruimte. Verwijderen gaat altijd naar de prullenbak.")
		.addToggle((toggle) => toggle.setValue(props.enabled).onChange((value) => runAction(() => props.setEnabled(value))));

	if (!props.enabled || !props.status) return;

	const { text, isError } = syncStatusText(props.status);
	const status = new Setting(containerEl).setName(text);
	if (isError) status.nameEl.addClass("mod-warning");

	if (props.status.kind === "held") {
		status.setDesc("Er staan veel verwijderingen tegelijk klaar. Controleer of dat klopt voordat je bevestigt.");
		status.addButton((button) =>
			button
				.setButtonText(`${props.status?.kind === "held" ? props.status.count : ""} verwijderen`)
				.setWarning()
				.onClick(() => runAction(props.confirmDeletes)),
		);
	}
	status.addButton((button) => button.setButtonText("Nu synchroniseren").onClick(() => runAction(props.syncNow)));
}
