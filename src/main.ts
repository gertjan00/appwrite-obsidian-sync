import { hostname } from "node:os";
import { Plugin } from "obsidian";
import { runAction } from "@/components/notify";
import { IS_DEV_BUILD, startDevReload } from "@/dev/reload";
import { renderStatusBar, Session } from "@/features/session";
import { isConnectionFilledIn, parseSettings, PluginSettings, SettingsTab } from "@/features/settings";

// Alleen de levenscyclus: instellingen laden, de sessie starten, UI registreren. De rest zit in features/.
export default class VaultSyncPlugin extends Plugin {
	private settings!: PluginSettings;
	private session!: Session;

	public async onload(): Promise<void> {
		this.settings = parseSettings(await this.loadData());
		this.session = new Session({ app: this.app, settings: this.settings, deviceName: hostname() });

		this.addSettingTab(
			new SettingsTab({ plugin: this, settings: this.settings, session: this.session, saveSettings: () => this.saveData(this.settings) }),
		);

		const statusBar = this.addStatusBarItem();
		renderStatusBar(statusBar, this.session.state);
		this.register(this.session.onChange(() => renderStatusBar(statusBar, this.session.state)));

		this.addCommand({
			id: "connect",
			name: "Opnieuw verbinden",
			callback: () => runAction(() => this.session.connect()),
		});

		// verbinden pas als Obsidian klaar is, zodat het opstarten niet wacht op de database
		this.app.workspace.onLayoutReady(() => {
			if (isConnectionFilledIn(this.settings)) runAction(() => this.session.connect());
		});

		if (IS_DEV_BUILD) runAction(() => startDevReload(this));
	}

	public async onunload(): Promise<void> {
		await this.session.close();
	}
}
