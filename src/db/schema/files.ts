import { sql } from "drizzle-orm";
import { datetime2, index, int, mssqlTable, nvarchar, primaryKey, unique, varbinary, varchar } from "drizzle-orm/mssql-core";
import { rowversionType, versionType } from "./custom-types";
import { devices, members, workspaces } from "./workspaces";

// Eén rij per pad in een werkruimte, voor altijd: verwijderen zet deleted_at (tombstone), opnieuw aanmaken zet hem
// weer op null. Zo zien andere apparaten een verwijdering als expliciet feit en nooit als "rij ontbreekt".
export const files = mssqlTable(
	"files",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`NEWID()`),
		workspaceId: varchar("workspace_id", { length: 36 })
			.notNull()
			.references(() => workspaces.id),
		// vault-pad met "/"; hoofdletters tellen niet mee door de collation, net als op Windows
		path: nvarchar("path", { length: 800 }).notNull(),
		// "text" | "binary" (zie features/sync/domain/content.ts)
		kind: varchar("kind", { length: 6 }).notNull(),
		textContent: nvarchar("text_content", { length: "max" }),
		binaryContent: varbinary("binary_content", { length: "max" }),
		// sha-256 (hex) van de bytes; null bij een tombstone
		checksum: varchar("checksum", { length: 64 }),
		size: int("size").notNull(),
		deletedAt: datetime2("deleted_at"),
		updatedAt: datetime2("updated_at").notNull().default(sql`SYSUTCDATETIME()`),
		updatedByMemberId: varchar("updated_by_member_id", { length: 36 })
			.notNull()
			.references(() => members.id),
		updatedByDeviceId: varchar("updated_by_device_id", { length: 36 })
			.notNull()
			.references(() => devices.id),
		// geen .notNull(): een rowversion is nooit null, maar zo hoeft een insert hem niet te geven (drizzle zet DEFAULT)
		version: rowversionType("version"),
	},
	(table) => [
		unique("uq_files_workspace_path").on(table.workspaceId, table.path),
		// "wat is er veranderd sinds versie X" per werkruimte
		index("ix_files_workspace_version").on(table.workspaceId, table.version),
		index("ix_files_updated_by_member").on(table.updatedByMemberId),
		index("ix_files_updated_by_device").on(table.updatedByDeviceId),
	],
);

// De stand van elk bestand bij de laatste sync, per apparaat (de "basis"). Staat in de database en niet lokaal:
// een andere of lege database heeft dan vanzelf geen basis, en zonder basis verwijdert de sync nooit iets.
export const deviceFiles = mssqlTable(
	"device_files",
	{
		deviceId: varchar("device_id", { length: 36 })
			.notNull()
			.references(() => devices.id),
		fileId: varchar("file_id", { length: 36 })
			.notNull()
			.references(() => files.id),
		workspaceId: varchar("workspace_id", { length: 36 })
			.notNull()
			.references(() => workspaces.id),
		// checksum van de inhoud die dit apparaat en de database toen allebei hadden; null = beide verwijderd
		checksum: varchar("checksum", { length: 64 }),
		// files.version op dat moment
		version: versionType("version").notNull(),
		syncedAt: datetime2("synced_at").notNull().default(sql`SYSUTCDATETIME()`),
	},
	(table) => [
		primaryKey({ columns: [table.deviceId, table.fileId] }),
		index("ix_device_files_workspace").on(table.workspaceId),
		index("ix_device_files_file").on(table.fileId),
	],
);

export type FileRow = typeof files.$inferSelect;
export type DeviceFileRow = typeof deviceFiles.$inferSelect;
