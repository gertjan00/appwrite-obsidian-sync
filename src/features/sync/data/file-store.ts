import { and, eq, gt, inArray, lt, SQL, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { files } from "@/db/schema";
import type { WorkspaceScope } from "@/features/workspaces";
import type { StoredContent } from "../domain/content";
import { pathKey } from "../domain/vault-port";

// SQL Server ligt hier op ~90 ms per vraag: alles wat per bestand gebeurt, gaat in pakketten.

export interface RemoteFile {
	id: string;
	path: string;
	// null = tombstone
	checksum: string | null;
	version: bigint;
	size: number;
}

const metaColumns = { id: files.id, path: files.path, checksum: files.checksum, version: files.version, size: files.size };

function toRemote(row: { id: string; path: string; checksum: string | null; version: bigint | null; size: number }): RemoteFile {
	if (row.version === null) throw new Error(`Bestand ${row.path} heeft geen versie.`);
	return { id: row.id, path: row.path, checksum: row.checksum, version: row.version, size: row.size };
}

function versionBytes(version: bigint): Buffer {
	const buffer = Buffer.alloc(8);
	buffer.writeBigUInt64BE(version);
	return buffer;
}

function versionFromBytes(value: unknown): bigint {
	if (!Buffer.isBuffer(value) || value.length !== 8) throw new Error("Versie uit de database is geen 8 bytes.");
	return value.readBigUInt64BE();
}

// SQL Server staat ~2100 parameters per vraag toe.
const PATHS_PER_QUERY = 500;

export async function listAllRemote(scope: WorkspaceScope): Promise<RemoteFile[]> {
	const rows = await getDb().select(metaColumns).from(files).where(eq(files.workspaceId, scope.workspaceId));
	return rows.map(toRemote);
}

// Alles wat veranderde na `after` (exclusief) en vóór `before` (exclusief). Met before = MIN_ACTIVE_ROWVERSION()
// mist een ronde nooit een wijziging die nog niet was vastgelegd toen hij keek.
export async function listRemoteChanged(scope: WorkspaceScope, after: bigint | null, before: bigint): Promise<RemoteFile[]> {
	const rows = await getDb()
		.select(metaColumns)
		.from(files)
		.where(and(eq(files.workspaceId, scope.workspaceId), lt(files.version, before), after === null ? undefined : gt(files.version, after)));
	return rows.map(toRemote);
}

export async function listRemoteByPaths(scope: WorkspaceScope, paths: readonly string[]): Promise<RemoteFile[]> {
	const result: RemoteFile[] = [];
	for (let i = 0; i < paths.length; i += PATHS_PER_QUERY) {
		const chunk = paths.slice(i, i + PATHS_PER_QUERY);
		const rows = await getDb()
			.select(metaColumns)
			.from(files)
			.where(and(eq(files.workspaceId, scope.workspaceId), inArray(files.path, chunk)));
		result.push(...rows.map(toRemote));
	}
	return result;
}

// De laagste versie die nog in een open transactie zit; alles daaronder is vastgelegd.
export async function minActiveVersion(): Promise<bigint> {
	const result = await getDb().execute<{ v: Buffer }>(sql`SELECT MIN_ACTIVE_ROWVERSION() AS v`);
	return versionFromBytes(result.recordset[0]?.v);
}

// ---- lezen in pakketten ------------------------------------------------------

export interface RemoteContent {
	content: StoredContent;
	checksum: string;
	version: bigint;
}

// Per id de inhoud. Een id die ontbreekt of intussen een tombstone is, zit niet in het resultaat.
export async function readContents(scope: WorkspaceScope, ids: readonly string[]): Promise<Map<string, RemoteContent>> {
	const result = new Map<string, RemoteContent>();
	if (ids.length === 0) return result;
	const rows = await getDb()
		.select({ id: files.id, kind: files.kind, text: files.textContent, binary: files.binaryContent, checksum: files.checksum, version: files.version })
		.from(files)
		.where(and(eq(files.workspaceId, scope.workspaceId), inArray(files.id, [...ids])));
	for (const row of rows) {
		if (row.checksum === null || row.version === null) continue;
		if (row.kind === "text") {
			if (row.text === null) throw new Error(`Tekstbestand ${row.id} heeft geen inhoud.`);
			result.set(row.id, { content: { kind: "text", text: row.text }, checksum: row.checksum, version: row.version });
		} else if (row.kind === "binary") {
			if (row.binary === null) throw new Error(`Binair bestand ${row.id} heeft geen inhoud.`);
			result.set(row.id, { content: { kind: "binary", bytes: new Uint8Array(row.binary) }, checksum: row.checksum, version: row.version });
		} else {
			throw new Error(`Onbekend soort bestand: ${row.kind}`);
		}
	}
	return result;
}

// ---- schrijven in pakketten ----------------------------------------------------

export interface NewContent {
	content: StoredContent;
	checksum: string;
	size: number;
}

export interface FileWrite {
	path: string;
	// null = nieuw pad (alleen invoegen als er nog geen rij is); anders alleen bijwerken als de rij nog op deze versie staat
	expectedVersion: bigint | null;
	// null = tombstone zetten
	value: NewContent | null;
}

function writeRow(write: FileWrite): SQL {
	const { value } = write;
	const content = value?.content ?? null;
	const text = content?.kind === "text" ? content.text : null;
	const bytes = content?.kind === "binary" ? Buffer.from(content.bytes) : null;
	const expected = write.expectedVersion === null ? null : versionBytes(write.expectedVersion);
	// expliciete CAST's: een null-parameter gaat als nvarchar mee en die zet SQL Server niet vanzelf om naar binair
	return sql`(${write.path}, CAST(${expected} AS binary(8)), ${content?.kind ?? "binary"}, CAST(${text} AS nvarchar(max)), CAST(${bytes} AS varbinary(max)), ${value?.checksum ?? null}, ${value?.size ?? 0}, ${value === null ? 1 : 0})`;
}

// Compare-and-swap voor een heel pakket in één vraag. Terug: per padsleutel de nieuwe stand, alleen voor de rijen
// die echt geschreven zijn. Een ontbrekend pad = iemand anders was eerder; de volgende ronde beslist opnieuw.
// HOLDLOCK: twee apparaten die tegelijk hetzelfde nieuwe pad invoegen, wachten op elkaar in plaats van te botsen.
export async function writeFiles(scope: WorkspaceScope, writes: readonly FileWrite[]): Promise<Map<string, RemoteFile>> {
	const result = new Map<string, RemoteFile>();
	if (writes.length === 0) return result;
	const response = await getDb().execute<{ id: string; path: string; checksum: string | null; version: Buffer; size: number }>(sql`
		SET NOCOUNT ON;
		DECLARE @out TABLE (id varchar(36), path nvarchar(800), checksum varchar(64), version binary(8), size int);
		MERGE files WITH (HOLDLOCK) AS t
		USING (VALUES ${sql.join(writes.map(writeRow), sql`, `)})
			AS s (path, expected_version, kind, text_content, binary_content, checksum, size, is_deleted)
		ON t.workspace_id = ${scope.workspaceId} AND t.path = s.path
		WHEN MATCHED AND t.version = s.expected_version THEN UPDATE SET
			kind = s.kind, text_content = s.text_content, binary_content = s.binary_content, checksum = s.checksum,
			size = s.size, deleted_at = CASE WHEN s.is_deleted = 1 THEN SYSUTCDATETIME() ELSE NULL END,
			updated_at = SYSUTCDATETIME(), updated_by_member_id = ${scope.memberId}, updated_by_device_id = ${scope.deviceId}
		WHEN NOT MATCHED BY TARGET AND s.expected_version IS NULL THEN
			INSERT (workspace_id, path, kind, text_content, binary_content, checksum, size, deleted_at, updated_by_member_id, updated_by_device_id)
			VALUES (${scope.workspaceId}, s.path, s.kind, s.text_content, s.binary_content, s.checksum, s.size,
				CASE WHEN s.is_deleted = 1 THEN SYSUTCDATETIME() ELSE NULL END, ${scope.memberId}, ${scope.deviceId})
		OUTPUT inserted.id, inserted.path, inserted.checksum, inserted.version, inserted.size INTO @out;
		SELECT id, path, checksum, version, size FROM @out;
	`);
	for (const row of response.recordset) {
		result.set(pathKey(row.path), { id: row.id, path: row.path, checksum: row.checksum, version: versionFromBytes(row.version), size: row.size });
	}
	return result;
}
