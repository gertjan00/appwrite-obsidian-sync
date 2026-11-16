import { BaseWrite, listBases, loadPullCursor, saveBases, savePullCursor, StoredBase } from "../data/base-store";
import { minActiveVersion } from "../data/file-store";
import { guard } from "../domain/guard";
import { pathKey } from "../domain/vault-port";
import { ExecuteContext, executeRound } from "./execute-round";
import { planRound } from "./plan-round";

export type RoundReport =
	| { kind: "busy" }
	| { kind: "stopped"; reason: string; paths: string[] }
	| {
			kind: "done";
			full: boolean;
			changed: number;
			conflicts: { path: string; copy: string }[];
			// verwijderingen die wachten op bevestiging (confirmDeletes)
			held: number;
			tooLarge: string[];
	  };

// Eén sync per open werkruimte op dit apparaat. Een ronde: plannen (wat is er lokaal en in de database veranderd),
// het vangnet (guard), uitvoeren. De eerste ronde is volledig; daarna alleen wat vault-events meldden (markDirty)
// en wat er sinds de cursor in de database veranderde. Basis en cursor blijven tussen rondes in het geheugen: alleen
// dit apparaat schrijft ze.
export class SyncEngine {
	private readonly dirty = new Map<string, string>();
	private full = true;
	private running = false;
	private deletesConfirmed = false;
	private bases = new Map<string, StoredBase>();
	private cursor: bigint | null = null;

	public constructor(private readonly ctx: ExecuteContext) {}

	public markDirty(path: string): void {
		this.dirty.set(pathKey(path), path);
	}

	// de volgende ronde voert ook een groot aantal verwijderingen uit
	public confirmDeletes(): void {
		this.deletesConfirmed = true;
	}

	public async runRound(): Promise<RoundReport> {
		if (this.running) return { kind: "busy" };
		this.running = true;
		const dirty = [...this.dirty.values()];
		this.dirty.clear();
		try {
			return await this.round(dirty);
		} catch (error) {
			for (const path of dirty) this.markDirty(path);
			// na een fout weer volledig beginnen: geheugen en database kunnen uiteenlopen
			this.full = true;
			throw error;
		} finally {
			this.running = false;
		}
	}

	private async round(dirty: string[]): Promise<RoundReport> {
		const { scope } = this.ctx;
		const full = this.full;
		const before = await minActiveVersion();
		if (full) {
			this.bases = new Map((await listBases(scope)).map((base) => [base.fileId, base]));
			this.cursor = await loadPullCursor(scope);
		}
		const plan = await planRound({ ...this.ctx, full, dirty, cursor: this.cursor, before, bases: [...this.bases.values()] });

		const checked = guard(plan, this.deletesConfirmed);
		if (checked.kind === "stop") {
			for (const path of dirty) this.markDirty(path);
			return { kind: "stopped", reason: checked.reason, paths: checked.paths };
		}

		const bases: BaseWrite[] = [];
		let executed;
		try {
			executed = await executeRound(this.ctx, checked.actions, bases);
		} finally {
			await saveBases(scope, bases);
			for (const base of bases) this.bases.set(base.fileId, { ...base, path: this.bases.get(base.fileId)?.path ?? null });
		}

		for (const path of executed.retry) this.markDirty(path);
		for (const { copy } of executed.conflicts) this.markDirty(copy);
		for (const planned of checked.held) this.markDirty(planned.path);
		if (checked.held.length === 0) this.deletesConfirmed = false;

		const cursor = before - 1n;
		if (cursor !== this.cursor) {
			await savePullCursor(scope, cursor);
			this.cursor = cursor;
		}
		this.full = false;
		return {
			kind: "done",
			full,
			changed: executed.changed,
			conflicts: executed.conflicts,
			held: checked.held.length,
			tooLarge: executed.tooLarge,
		};
	}
}
