import { App, normalizePath, TFile } from "obsidian";
import type { VaultEntry, VaultPort } from "../domain/vault-port";

// VaultPort om app.vault. Verwijderen gaat altijd naar de prullenbak van de vault (.trash), zodat het via SharePoint
// en in Obsidian terug te halen is. Hernoemen via vault.rename en niet via fileManager: die past links in andere
// notities aan, en dat zou een conflictkopie andere bestanden laten wijzigen.
export function createObsidianVault(app: App): VaultPort {
	const { vault } = app;

	// Obsidian zoekt paden hoofdlettergevoelig, Windows en de database niet: valt de exacte naam mis, zoek dan zonder
	// hoofdletters (komt zelden voor, dus een lijst doorlopen is goed genoeg).
	const fileAt = (path: string): TFile | null => {
		const exact = vault.getFileByPath(normalizePath(path));
		if (exact) return exact;
		const lower = path.toLowerCase();
		return vault.getFiles().find((file) => file.path.toLowerCase() === lower) ?? null;
	};

	const entry = (file: TFile): VaultEntry => ({ path: file.path, mtime: file.stat.mtime, size: file.stat.size });

	const ensureFolder = async (path: string): Promise<void> => {
		const folder = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
		if (folder === "" || vault.getAbstractFileByPath(folder)) return;
		await vault.createFolder(folder);
	};

	const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer =>
		bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

	return {
		async list() {
			return vault.getFiles().map(entry);
		},
		async stat(path) {
			const file = fileAt(path);
			return file ? entry(file) : null;
		},
		async read(path) {
			const file = fileAt(path);
			if (!file) throw new Error(`Bestand ${path} bestaat niet in de vault.`);
			return new Uint8Array(await vault.readBinary(file));
		},
		async write(path, bytes) {
			const file = fileAt(path);
			if (file) {
				await vault.modifyBinary(file, toArrayBuffer(bytes));
				return;
			}
			await ensureFolder(normalizePath(path));
			await vault.createBinary(normalizePath(path), toArrayBuffer(bytes));
		},
		async rename(from, to) {
			const file = fileAt(from);
			if (!file) throw new Error(`Bestand ${from} bestaat niet in de vault.`);
			await ensureFolder(normalizePath(to));
			await vault.rename(file, normalizePath(to));
		},
		async trash(path) {
			const file = fileAt(path);
			if (!file) throw new Error(`Bestand ${path} bestaat niet in de vault.`);
			await vault.trash(file, false);
		},
		exists(path) {
			return vault.getAbstractFileByPath(normalizePath(path)) !== null || fileAt(path) !== null;
		},
	};
}
