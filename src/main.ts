import { hostname } from "node:os";
import { Notice, Plugin, TAbstractFile, TFile } from "obsidian";
import { runAction } from "@/components/notify";
import { IS_DEV_BUILD, startDevReload } from "@/dev/reload";
import { renderStatusBar, Session } from "@/features/session";
import { isConnectionFilledIn, parseSettings, PluginSettings, SettingsTab } from "@/features/settings";
import { createObsidianVault } from "@/features/sync";

const SYNC_INTERVAL_MS = 5_000;

// Alleen de levenscyclus: instellingen laden, de sessie starten, UI en events registreren. De rest zit in features/.
export default class VaultSyncPlugin extends Plugin {
	private settings!: PluginSettings;
	private session!: Session;

	public async onload(): Promise<void> {
		this.settings = parseSettings(await this.loadData());
		this.session = new Session({
			app: this.app,
			settings: this.settings,
			deviceName: hostname(),
			vault: createObsidianVault(this.app),
			syncEvents: {
				onConflict: (path, copy) => new Notice(`Conflict in ${path}: jouw versie staat in ${copy}.`, 15_000),
				onTooLarge: (path) => new Notice(`${path} is te groot om te synchroniseren.`, 10_000),
				onError: (message) => new Notice(`Vault sync: ${message}`, 15_000),
			},
		});

		this.addSettingTab(
			new SettingsTab({ plugin: this, settings: this.settings, session: this.session, saveSettings: () => this.saveData(this.settings) }),
		);

		const statusBar = this.addStatusBarItem();
		renderStatusBar(statusBar, this.session);
		this.register(this.session.onChange(() => renderStatusBar(statusBar, this.session)));

		this.addCommand({
			id: "connect",
			name: "Opnieuw verbinden",
			callback: () => runAction(() => this.session.connect()),
		});
		this.addCommand({
			id: "sync-now",
			name: "Nu synchroniseren",
			callback: () => runAction(() => this.session.syncTick()),
		});

		// pas na het laden van de vault: anders komt er voor elk bestand een "create"-event
		this.app.workspace.onLayoutReady(() => {
			const dirty = (file: TAbstractFile): void => {
				if (file instanceof TFile) this.session.markDirty(file.path);
			};
			this.registerEvent(this.app.vault.on("create", dirty));
			this.registerEvent(this.app.vault.on("modify", dirty));
			this.registerEvent(this.app.vault.on("delete", dirty));
			this.registerEvent(
				this.app.vault.on("rename", (file, oldPath) => {
					dirty(file);
					this.session.markDirty(oldPath);
				}),
			);
			this.registerInterval(window.setInterval(() => runAction(() => this.session.syncTick()), SYNC_INTERVAL_MS));

			if (isConnectionFilledIn(this.settings)) runAction(() => this.session.connect());
		});

		if (IS_DEV_BUILD) runAction(() => startDevReload(this));
	}

	public async onunload(): Promise<void> {
		await this.session.close();
	}
}
