import type { WorkspaceScope } from "@/features/workspaces";
import type { VaultPort } from "../domain/vault-port";
import { LocalIndex } from "./local-index";
import { RoundReport, SyncEngine } from "./sync-engine";

export type SyncStatus =
	| { kind: "starting" }
	| { kind: "synced"; at: Date }
	| { kind: "held"; count: number }
	| { kind: "stopped"; reason: string }
	| { kind: "error"; message: string };

export interface SyncEvents {
	// lokale versie hernoemd naar `copy`, de versie uit de database staat op `path`
	onConflict(path: string, copy: string): void;
	onTooLarge(path: string): void;
	onError(message: string): void;
}

// Draait de rondes van één SyncEngine en houdt bij hoe het ervoor staat, voor de statusbalk en de instellingen.
// Een fout stopt de sync niet: de volgende tik begint weer met een volledige ronde.
export class SyncController {
	private readonly engine: SyncEngine;
	private current: SyncStatus = { kind: "starting" };
	private readonly listeners = new Set<() => void>();
	private readonly reportedTooLarge = new Set<string>();

	public constructor(
		scope: WorkspaceScope,
		vault: VaultPort,
		memberName: string,
		private readonly events: SyncEvents,
	) {
		this.engine = new SyncEngine({ scope, vault, index: new LocalIndex(vault), memberName, now: () => new Date() });
	}

	public get status(): SyncStatus {
		return this.current;
	}

	public onChange(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	private set(status: SyncStatus): void {
		this.current = status;
		for (const listener of this.listeners) listener();
	}

	public markDirty(path: string): void {
		this.engine.markDirty(path);
	}

	public async confirmDeletes(): Promise<void> {
		this.engine.confirmDeletes();
		await this.tick();
	}

	public async tick(): Promise<void> {
		let report: RoundReport;
		try {
			report = await this.engine.runRound();
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			if (this.current.kind !== "error" || this.current.message !== message) this.events.onError(message);
			this.set({ kind: "error", message });
			console.error("[vault-sync] sync-ronde mislukt", error);
			return;
		}
		if (report.kind === "busy") return;
		if (report.kind === "stopped") {
			if (this.current.kind !== "stopped") this.events.onError(report.reason);
			this.set({ kind: "stopped", reason: report.reason });
			return;
		}
		for (const { path, copy } of report.conflicts) this.events.onConflict(path, copy);
		for (const path of report.tooLarge) {
			if (this.reportedTooLarge.has(path)) continue;
			this.reportedTooLarge.add(path);
			this.events.onTooLarge(path);
		}
		this.set(report.held > 0 ? { kind: "held", count: report.held } : { kind: "synced", at: new Date() });
	}

	public dispose(): void {
		this.listeners.clear();
	}
}
