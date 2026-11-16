import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { deviceFiles, devices, files } from "@/db/schema";
import type { WorkspaceScope } from "@/features/workspaces";
import type { BaseState } from "../domain/decide";

export interface StoredBase extends BaseState {
	fileId: string;
	// null = de rij in files bestaat niet meer (zou niet moeten kunnen: foreign key); dat is een anomalie
	path: string | null;
}

// De basis van dit apparaat voor alle bestanden van de werkruimte.
export async function listBases(scope: WorkspaceScope): Promise<StoredBase[]> {
	return getDb()
		.select({ fileId: deviceFiles.fileId, checksum: deviceFiles.checksum, version: deviceFiles.version, path: files.path })
		.from(deviceFiles)
		.leftJoin(files, and(eq(files.id, deviceFiles.fileId), eq(files.workspaceId, scope.workspaceId)))
		.where(and(eq(deviceFiles.deviceId, scope.deviceId), eq(deviceFiles.workspaceId, scope.workspaceId)));
}

export interface BaseWrite extends BaseState {
	fileId: string;
}

// 3 parameters per rij, ruim onder de ~2100 per vraag
const BASES_PER_QUERY = 500;

function versionBytes(version: bigint): Buffer {
	const buffer = Buffer.alloc(8);
	buffer.writeBigUInt64BE(version);
	return buffer;
}

// Alle basissen van een ronde in één (of een paar) vragen.
export async function saveBases(scope: WorkspaceScope, writes: readonly BaseWrite[]): Promise<void> {
	for (let i = 0; i < writes.length; i += BASES_PER_QUERY) {
		const chunk = writes.slice(i, i + BASES_PER_QUERY);
		const rows = chunk.map((w) => sql`(${w.fileId}, CAST(${w.checksum} AS varchar(64)), CAST(${versionBytes(w.version)} AS binary(8)))`);
		await getDb().execute(sql`
			MERGE device_files WITH (HOLDLOCK) AS t
			USING (VALUES ${sql.join(rows, sql`, `)}) AS s (file_id, checksum, version)
			ON t.device_id = ${scope.deviceId} AND t.file_id = s.file_id
			WHEN MATCHED THEN UPDATE SET checksum = s.checksum, version = s.version, synced_at = SYSUTCDATETIME()
			WHEN NOT MATCHED THEN INSERT (device_id, file_id, workspace_id, checksum, version)
				VALUES (${scope.deviceId}, s.file_id, ${scope.workspaceId}, s.checksum, s.version);
		`);
	}
}

export async function loadPullCursor(scope: WorkspaceScope): Promise<bigint | null> {
	const [row] = await getDb()
		.select({ cursor: devices.pullCursor })
		.from(devices)
		.where(and(eq(devices.id, scope.deviceId), eq(devices.workspaceId, scope.workspaceId)));
	if (!row) throw new Error("Apparaat niet gevonden in de werkruimte.");
	return row.cursor;
}

export async function savePullCursor(scope: WorkspaceScope, cursor: bigint): Promise<void> {
	await getDb()
		.update(devices)
		.set({ pullCursor: cursor })
		.where(and(eq(devices.id, scope.deviceId), eq(devices.workspaceId, scope.workspaceId)));
}
