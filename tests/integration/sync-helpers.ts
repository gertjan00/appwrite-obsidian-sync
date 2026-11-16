import { LocalIndex, RoundReport, SyncEngine } from "@/features/sync";
import { aDeviceIn, aWorkspace, scopeOf } from "./builders";
import { MemoryVault } from "./memory-vault";

const AT = new Date(2026, 10, 16, 9, 4);

export interface Device {
	workspaceId: string;
	vault: MemoryVault;
	engine: SyncEngine;
	// opnieuw opstarten: nieuwe engine, eerste ronde weer volledig
	restart(): void;
}

export async function device(identity: Parameters<typeof scopeOf>[0], memberName: string, vault = new MemoryVault()): Promise<Device> {
	const scope = await scopeOf(identity);
	const make = (): SyncEngine => new SyncEngine({ scope, vault, index: new LocalIndex(vault), memberName, now: () => AT });
	const result: Device = { workspaceId: scope.workspaceId, vault, engine: make(), restart: () => (result.engine = make()) };
	return result;
}

export async function twoDevices(): Promise<{ a: Device; b: Device }> {
	const anna = await aWorkspace("Anna", "PC-ANNA");
	const bram = await aDeviceIn(anna.workspaceId, "Bram", "PC-BRAM");
	return { a: await device(anna, "Anna"), b: await device(bram, "Bram") };
}

export async function round(d: Device): Promise<Extract<RoundReport, { kind: "done" }>> {
	const report = await d.engine.runRound();
	if (report.kind !== "done") throw new Error(`Verwacht een gewone ronde, kreeg ${JSON.stringify(report)}`);
	return report;
}

// gebruiker past iets aan in Obsidian: het bestand verandert en er komt een vault-event
export function edit(d: Device, path: string, text: string): void {
	d.vault.put(path, text);
	d.engine.markDirty(path);
}
export function userDeletes(d: Device, path: string): void {
	d.vault.remove(path);
	d.engine.markDirty(path);
}

