import { sql } from "drizzle-orm";
import { datetime2, index, mssqlTable, nvarchar, unique, varchar } from "drizzle-orm/mssql-core";
import { versionType } from "./custom-types";

// Een werkruimte is één gedeelde vault. Een database kan er meerdere hebben.
export const workspaces = mssqlTable(
	"workspaces",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`NEWID()`),
		createdAt: datetime2("created_at").notNull().default(sql`SYSUTCDATETIME()`),
		name: nvarchar("name", { length: 200 }).notNull(),
	},
	(table) => [unique("uq_workspaces_name").on(table.name)],
);

// Een persoon in de werkruimte: naam en kleur voor "wie zit waar" en "laatst gewijzigd door".
export const members = mssqlTable(
	"members",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`NEWID()`),
		createdAt: datetime2("created_at").notNull().default(sql`SYSUTCDATETIME()`),
		workspaceId: varchar("workspace_id", { length: 36 })
			.notNull()
			.references(() => workspaces.id),
		name: nvarchar("name", { length: 100 }).notNull(),
		// #rrggbb
		color: varchar("color", { length: 7 }).notNull(),
	},
	(table) => [
		index("ix_members_workspace").on(table.workspaceId),
		// hoofdletters tellen niet mee door de collation
		unique("uq_members_workspace_name").on(table.workspaceId, table.name),
	],
);

// Eén installatie van de plugin bij een lid. Onthoudt later per bestand de stand van de laatste sync.
export const devices = mssqlTable(
	"devices",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`NEWID()`),
		createdAt: datetime2("created_at").notNull().default(sql`SYSUTCDATETIME()`),
		lastSeenAt: datetime2("last_seen_at").notNull().default(sql`SYSUTCDATETIME()`),
		workspaceId: varchar("workspace_id", { length: 36 })
			.notNull()
			.references(() => workspaces.id),
		memberId: varchar("member_id", { length: 36 })
			.notNull()
			.references(() => members.id),
		// bijv. de computernaam, zodat een lid zijn apparaten uit elkaar houdt
		name: nvarchar("name", { length: 100 }).notNull(),
		// tot welke files.version dit apparaat wijzigingen heeft opgehaald; null = nog nooit
		pullCursor: versionType("pull_cursor"),
	},
	(table) => [index("ix_devices_workspace").on(table.workspaceId), index("ix_devices_member").on(table.memberId)],
);

export type WorkspaceRow = typeof workspaces.$inferSelect;
export type MemberRow = typeof members.$inferSelect;
export type DeviceRow = typeof devices.$inferSelect;
