import type { WorkspaceScope } from "@/features/workspaces";
import { sha256Hex } from "@/lib/hash";
import type { BaseWrite } from "../data/base-store";
import { FileWrite, readContents, RemoteFile, writeFiles } from "../data/file-store";
import { conflictPath } from "../domain/conflict-name";
import { toBytes, toStoredContent } from "../domain/content";
import { pathKey, VaultPort } from "../domain/vault-port";
import type { LocalIndex } from "./local-index";
import type { Planned } from "./plan-round";

// Grotere bestanden gaan (nog) niet mee: één rij van honderden MB's vertraagt elke sync voor iedereen.
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
// Pakketgrootte: genoeg om de ~90 ms per vraag weg te werken, klein genoeg voor één verzoek.
const BATCH_BYTES = 8 * 1024 * 1024;
const BATCH_ROWS = 200;

export interface ExecuteContext {
	scope: WorkspaceScope;
	vault: VaultPort;
	index: LocalIndex;
	memberName: string;
	now(): Date;
}

export interface ExecuteResult {
	changed: number;
	// iets veranderde tussen plannen en uitvoeren (lokaal of door een ander apparaat): volgende ronde opnieuw
	retry: string[];
	tooLarge: string[];
	conflicts: { path: string; copy: string }[];
}

interface Download {
	path: string;
	remote: RemoteFile;
	// zo moet het lokale bestand nog zijn vlak voor het schrijven (null = afwezig)
	expectedLocal: string | null;
}

function requireRemote(planned: Planned): RemoteFile {
	if (!planned.remote) throw new Error(`${planned.action.kind} zonder rij in de database: ${planned.path}`);
	return planned.remote;
}

function batches<T>(items: readonly T[], sizeOf: (item: T) => number): T[][] {
	const result: T[][] = [];
	let current: T[] = [];
	let bytes = 0;
	for (const item of items) {
		const size = sizeOf(item);
		if (current.length > 0 && (current.length >= BATCH_ROWS || bytes + size > BATCH_BYTES)) {
			result.push(current);
			current = [];
			bytes = 0;
		}
		current.push(item);
		bytes += size;
	}
	if (current.length > 0) result.push(current);
	return result;
}

// Voert de acties van een ronde uit. Elke nieuwe basis gaat in `bases`; de aanroeper slaat die op, ook als dit
// halverwege gooit (zonder basis beslist de volgende ronde veilig opnieuw).
export async function executeRound(ctx: ExecuteContext, actions: readonly Planned[], bases: BaseWrite[]): Promise<ExecuteResult> {
	const result: ExecuteResult = { changed: 0, retry: [], tooLarge: [], conflicts: [] };
	const downloads: Download[] = [];
	const writes: { planned: Planned; write: FileWrite }[] = [];

	for (const planned of actions) {
		const { kind } = planned.action;
		if (kind === "none") continue;
		if (kind === "anomaly") throw new Error(`Een anomalie hoort de ronde te stoppen: ${planned.path}`);

		if (kind === "record") {
			const remote = requireRemote(planned);
			bases.push({ fileId: remote.id, checksum: remote.checksum, version: remote.version });
			result.changed++;
		} else if (kind === "delete-local") {
			// De enige plek waar de sync een lokaal bestand weghaalt. decide() geeft dit alleen bij een tombstone en een
			// lokaal bestand dat sinds de basis niet veranderde; vlak voor het weghalen wordt dat nog eens gecontroleerd.
			const remote = requireRemote(planned);
			if (!planned.base || planned.base.checksum === null || remote.checksum !== null) {
				throw new Error(`delete-local zonder basis of zonder tombstone: ${planned.path}`);
			}
			if ((await ctx.index.checksumOf(planned.path)) !== planned.base.checksum) {
				result.retry.push(planned.path);
				continue;
			}
			await ctx.vault.trash(planned.path);
			ctx.index.forget(planned.path);
			bases.push({ fileId: remote.id, checksum: null, version: remote.version });
			result.changed++;
		} else if (kind === "conflict") {
			const remote = requireRemote(planned);
			if ((await ctx.index.checksumOf(planned.path)) !== planned.local) {
				result.retry.push(planned.path);
				continue;
			}
			const copy = conflictPath(planned.path, ctx.memberName, ctx.now(), (candidate) => ctx.vault.exists(candidate));
			await ctx.vault.rename(planned.path, copy);
			ctx.index.forget(planned.path);
			result.conflicts.push({ path: planned.path, copy });
			downloads.push({ path: planned.path, remote, expectedLocal: null });
		} else if (kind === "download") {
			downloads.push({ path: planned.path, remote: requireRemote(planned), expectedLocal: planned.local });
		} else if (kind === "upload") {
			const bytes = await ctx.vault.read(planned.path);
			if (bytes.length > MAX_FILE_BYTES) {
				result.tooLarge.push(planned.path);
				continue;
			}
			const checksum = await sha256Hex(bytes);
			if (checksum !== planned.local) {
				result.retry.push(planned.path);
				continue;
			}
			const value = { content: toStoredContent(planned.path, bytes), checksum, size: bytes.length };
			writes.push({ planned, write: { path: planned.remote?.path ?? planned.path, expectedVersion: planned.remote?.version ?? null, value } });
		} else {
			// delete-remote: alleen als het lokale bestand er echt nog steeds niet is
			const remote = requireRemote(planned);
			if ((await ctx.index.checksumOf(planned.path)) !== null) {
				result.retry.push(planned.path);
				continue;
			}
			writes.push({ planned, write: { path: remote.path, expectedVersion: remote.version, value: null } });
		}
	}

	for (const batch of batches(writes, (w) => w.write.value?.size ?? 0)) {
		const saved = await writeFiles(
			ctx.scope,
			batch.map((w) => w.write),
		);
		for (const { planned, write } of batch) {
			const row = saved.get(pathKey(write.path));
			if (!row) {
				result.retry.push(planned.path);
				continue;
			}
			bases.push({ fileId: row.id, checksum: write.value?.checksum ?? null, version: row.version });
			result.changed++;
		}
	}

	for (const batch of batches(downloads, (d) => d.remote.size)) {
		const contents = await readContents(
			ctx.scope,
			batch.map((d) => d.remote.id),
		);
		for (const download of batch) {
			const stored = contents.get(download.remote.id);
			if (!stored || stored.version !== download.remote.version) {
				result.retry.push(download.path);
				continue;
			}
			const bytes = toBytes(stored.content);
			if ((await sha256Hex(bytes)) !== stored.checksum) throw new Error(`Inhoud van ${download.path} in de database klopt niet met de checksum.`);
			if ((await ctx.index.checksumOf(download.path)) !== download.expectedLocal) {
				result.retry.push(download.path);
				continue;
			}
			await ctx.vault.write(download.path, bytes);
			await ctx.index.remember(download.path, stored.checksum);
			bases.push({ fileId: download.remote.id, checksum: stored.checksum, version: stored.version });
			result.changed++;
		}
	}

	return result;
}
