import { sha256Hex } from "@/lib/hash";
import { pathKey, VaultEntry, VaultPort } from "../domain/vault-port";

// Checksums van lokale bestanden, onthouden op mtime + grootte, zodat een ronde niet elke keer de hele vault
// opnieuw hoeft te lezen. Alleen in het geheugen: na een herstart rekent de eerste (volledige) ronde alles opnieuw.
export class LocalIndex {
	private readonly cache = new Map<string, { mtime: number; size: number; checksum: string }>();

	public constructor(private readonly vault: VaultPort) {}

	// null = het bestand is er niet
	public async checksumOf(path: string): Promise<string | null> {
		const entry = await this.vault.stat(path);
		return entry ? this.checksumOfEntry(entry) : null;
	}

	public async checksumOfEntry(entry: VaultEntry): Promise<string> {
		const cached = this.cache.get(pathKey(entry.path));
		if (cached && cached.mtime === entry.mtime && cached.size === entry.size) return cached.checksum;
		const checksum = await sha256Hex(await this.vault.read(entry.path));
		this.cache.set(pathKey(entry.path), { mtime: entry.mtime, size: entry.size, checksum });
		return checksum;
	}

	// na zelf schrijven: de stand die we net neerzetten
	public async remember(path: string, checksum: string): Promise<void> {
		const entry = await this.vault.stat(path);
		if (!entry) throw new Error(`Net geschreven bestand ${path} is er niet.`);
		this.cache.set(pathKey(path), { mtime: entry.mtime, size: entry.size, checksum });
	}

	public forget(path: string): void {
		this.cache.delete(pathKey(path));
	}
}
