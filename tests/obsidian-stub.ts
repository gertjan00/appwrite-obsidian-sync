// Het npm-pakket "obsidian" bevat alleen types; in de tests verwijst vitest er naar dit bestand (vitest.config.mts).
// De tests roepen geen UI aan: dit hoeft alleen te bestaan zodat de publieke API's van de modules laden.
// Wordt een van deze klassen in een test toch gebruikt, dan gooit hij, zodat dat niet stil misgaat.
function notInTests(name: string): never {
	throw new Error(`obsidian.${name} is niet beschikbaar in tests.`);
}

export class Notice {
	public constructor() {
		notInTests("Notice");
	}
}
export class Setting {
	public constructor() {
		notInTests("Setting");
	}
}
export class SecretComponent {
	public constructor() {
		notInTests("SecretComponent");
	}
}
export class Plugin {}
export class PluginSettingTab {}
export class TFile {}
export class TAbstractFile {}
export function normalizePath(path: string): string {
	return notInTests(`normalizePath(${path})`);
}
