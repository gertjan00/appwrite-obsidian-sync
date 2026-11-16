import { Notice } from "obsidian";

// De grens waar onverwachte fouten zichtbaar worden: een Notice voor de gebruiker en de volledige fout in de
// console. Gebruik runAction voor elke knop, elk command en elke achtergrondronde.
export function showError(error: unknown): void {
	const message = error instanceof Error ? error.message : String(error);
	new Notice(`Vault sync: ${message}`, 10_000);
	console.error("[vault-sync]", error);
}

export function runAction(work: () => Promise<void>): void {
	work().catch(showError);
}
