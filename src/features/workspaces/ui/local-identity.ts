import { App } from "obsidian";
import { LocalIdentity, parseLocalIdentity } from "../domain/identity";

// Per apparaat en per vault (Obsidian local storage). Bewust niet in data.json: die staat in .obsidian en gaat via
// SharePoint naar collega's, terwijl elk apparaat zijn eigen lid en apparaat-id heeft.
const KEY = "vault-sync-identity";

export function loadLocalIdentity(app: App): LocalIdentity | null {
	const stored: unknown = app.loadLocalStorage(KEY);
	return parseLocalIdentity(stored);
}

export function saveLocalIdentity(app: App, identity: LocalIdentity | null): void {
	app.saveLocalStorage(KEY, identity);
}
