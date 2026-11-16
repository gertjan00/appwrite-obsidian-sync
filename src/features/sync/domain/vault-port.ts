// Wat de sync van een vault nodig heeft. In de plugin een adapter om app.vault (ui/obsidian-vault.ts), in de
// integratietests een in-memory vault. Paden zijn vault-paden met "/".
export interface VaultEntry {
	path: string;
	mtime: number;
	size: number;
}

export interface VaultPort {
	list(): Promise<VaultEntry[]>;
	stat(path: string): Promise<VaultEntry | null>;
	// gooit als het bestand er niet is
	read(path: string): Promise<Uint8Array>;
	// maakt ontbrekende mappen aan; overschrijft een bestaand bestand
	write(path: string, bytes: Uint8Array): Promise<void>;
	rename(from: string, to: string): Promise<void>;
	// naar de prullenbak van de vault, nooit hard verwijderen
	trash(path: string): Promise<void>;
	exists(path: string): boolean;
}

// Paden vergelijken zoals Windows en de database-collation dat doen: hoofdletters tellen niet mee.
export function pathKey(path: string): string {
	return path.toLowerCase();
}
