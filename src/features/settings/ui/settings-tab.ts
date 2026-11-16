import { Notice, Plugin, PluginSettingTab } from "obsidian";
import { renderConnectionSection } from "@/features/connection";
import type { Session } from "@/features/session";
import { statusText } from "@/features/session";
import { renderWorkspaceSection } from "@/features/workspaces";
import type { PluginSettings } from "../domain/settings";

export interface SettingsTabHost {
	plugin: Plugin;
	settings: PluginSettings;
	session: Session;
	saveSettings(): Promise<void>;
}

// Voegt de secties van de modules samen. Tekent zichzelf opnieuw als de sessie verandert, zolang hij open is.
export class SettingsTab extends PluginSettingTab {
	private unsubscribe: (() => void) | null = null;

	public constructor(private readonly host: SettingsTabHost) {
		super(host.plugin.app, host.plugin);
	}

	public display(): void {
		this.unsubscribe?.();
		this.unsubscribe = this.host.session.onChange(() => this.render());
		this.render();
	}

	public hide(): void {
		this.unsubscribe?.();
		this.unsubscribe = null;
	}

	private render(): void {
		const { containerEl } = this;
		const { session, settings } = this.host;
		const state = session.state;
		containerEl.empty();

		renderConnectionSection(containerEl, {
			app: this.app,
			settings: settings.connection,
			save: () => this.host.saveSettings(),
			status: state.kind === "connected" ? { text: `Verbonden met ${state.database}`, isError: false } : statusText(state),
			busy: state.kind === "connecting",
			connect: () => session.connect(),
		});

		if (state.kind !== "connected") return;

		renderWorkspaceSection(containerEl, {
			workspace: state.workspace,
			error: state.workspaceError,
			workspaces: state.workspaces,
			suggestedWorkspaceName: this.app.vault.getName(),
			join: async (workspaceId, memberName) => {
				const result = await session.join(workspaceId, memberName);
				if (!result.ok) new Notice(result.error);
			},
			create: async (workspaceName, memberName) => {
				const result = await session.create(workspaceName, memberName);
				if (!result.ok) new Notice(result.error);
			},
			leave: () => session.leave(),
		});
	}
}
