import type { App } from "obsidian";

// Sync aan of uit, per apparaat en per vault (local storage, niet data.json: die gaat via SharePoint naar iedereen).
// Standaard uit: niemand begint per ongeluk te synchroniseren doordat een collega de plugin aanzette.
const KEY = "vault-sync-enabled";

export function loadSyncEnabled(app: App): boolean {
	const value: unknown = app.loadLocalStorage(KEY);
	if (value === null) return false;
	if (typeof value !== "boolean") throw new Error(`Ongeldige waarde voor ${KEY} in local storage.`);
	return value;
}

export function saveSyncEnabled(app: App, enabled: boolean): void {
	app.saveLocalStorage(KEY, enabled);
}
