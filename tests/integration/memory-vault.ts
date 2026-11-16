import type { VaultEntry, VaultPort } from "@/features/sync";

// Een vault in het geheugen, als één "apparaat" in de sync-tests. Houdt bij wat er in de prullenbak ging, zodat een
// test kan controleren dat er niets (of precies het verwachte) is weggehaald. Paden zijn hoofdletterongevoelig,
// zoals op Windows.
export class MemoryVault implements VaultPort {
	private readonly files = new Map<string, { path: string; bytes: Uint8Array; mtime: number }>();
	public readonly trashed: string[] = [];
	private clock = 1;

	private key(path: string): string {
		return path.toLowerCase();
	}

	// ---- voor de test ----
	public put(path: string, text: string): void {
		this.files.set(this.key(path), { path, bytes: new TextEncoder().encode(text), mtime: this.clock++ });
	}
	public putBytes(path: string, bytes: Uint8Array): void {
		this.files.set(this.key(path), { path, bytes, mtime: this.clock++ });
	}
	public text(path: string): string | null {
		const file = this.files.get(this.key(path));
		return file ? new TextDecoder().decode(file.bytes) : null;
	}
	public bytes(path: string): Uint8Array | null {
		return this.files.get(this.key(path))?.bytes ?? null;
	}
	public paths(): string[] {
		return [...this.files.values()].map((file) => file.path).sort();
	}
	// zonder event: zoals een bestand dat buiten Obsidian om verdwijnt
	public remove(path: string): void {
		this.files.delete(this.key(path));
	}

	// ---- VaultPort ----
	public async list(): Promise<VaultEntry[]> {
		return [...this.files.values()].map((file) => ({ path: file.path, mtime: file.mtime, size: file.bytes.length }));
	}
	public async stat(path: string): Promise<VaultEntry | null> {
		const file = this.files.get(this.key(path));
		return file ? { path: file.path, mtime: file.mtime, size: file.bytes.length } : null;
	}
	public async read(path: string): Promise<Uint8Array> {
		const file = this.files.get(this.key(path));
		if (!file) throw new Error(`MemoryVault: ${path} bestaat niet`);
		return file.bytes;
	}
	public async write(path: string, bytes: Uint8Array): Promise<void> {
		this.files.set(this.key(path), { path, bytes: new Uint8Array(bytes), mtime: this.clock++ });
	}
	public async rename(from: string, to: string): Promise<void> {
		const file = this.files.get(this.key(from));
		if (!file) throw new Error(`MemoryVault: ${from} bestaat niet`);
		if (this.files.has(this.key(to))) throw new Error(`MemoryVault: ${to} bestaat al`);
		this.files.delete(this.key(from));
		this.files.set(this.key(to), { ...file, path: to, mtime: this.clock++ });
	}
	public async trash(path: string): Promise<void> {
		if (!this.files.delete(this.key(path))) throw new Error(`MemoryVault: ${path} bestaat niet`);
		this.trashed.push(path);
	}
	public exists(path: string): boolean {
		return this.files.has(this.key(path));
	}
}
