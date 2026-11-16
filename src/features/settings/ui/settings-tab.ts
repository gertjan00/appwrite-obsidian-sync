import { Notice, Plugin, PluginSettingTab } from "obsidian";
import { renderConnectionSection } from "@/features/connection";
import type { Session } from "@/features/session";
import { statusText } from "@/features/session";
import { renderSyncSection } from "@/features/sync";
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
	private syncEl: HTMLElement | null = null;
	// wat er bij de laatste volledige tekening stond; alleen als dat verandert, alles opnieuw
	private drawn: { state: unknown; enabled: boolean } | null = null;

	public constructor(private readonly host: SettingsTabHost) {
		super(host.plugin.app, host.plugin);
	}

	public display(): void {
		this.unsubscribe?.();
		this.unsubscribe = this.host.session.onChange(() => this.refresh());
		this.render();
	}

	public hide(): void {
		this.unsubscribe?.();
		this.unsubscribe = null;
	}

	private refresh(): void {
		const { session } = this.host;
		if (this.drawn && this.drawn.state === session.state && this.drawn.enabled === session.syncEnabled) this.renderSync();
		else this.render();
	}

	private render(): void {
		const { containerEl } = this;
		const { session, settings } = this.host;
		const state = session.state;
		containerEl.empty();
		this.syncEl = null;
		this.drawn = { state, enabled: session.syncEnabled };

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

		if (!state.workspace) return;
		this.syncEl = containerEl.createDiv();
		this.renderSync();
	}

	// Alleen het sync-blok: de status verandert elke ronde, en de rest opnieuw tekenen zou een half ingevuld veld wissen.
	private renderSync(): void {
		const el = this.syncEl;
		if (!el) return;
		const { session } = this.host;
		el.empty();
		renderSyncSection(el, {
			enabled: session.syncEnabled,
			status: session.syncStatus,
			setEnabled: (enabled) => session.setSyncEnabled(enabled),
			syncNow: () => session.syncTick(),
			confirmDeletes: () => session.confirmDeletes(),
		});
	}
}
