import mssql from "mssql";

// Past de meegebundelde migraties (src/db/migrations/index.ts) toe op een database. Draait bij elk verbinden:
// een database die al bij is, kost één query. Meerdere apparaten tegelijk is veilig: een applock op de database
// zorgt dat er één tegelijk migreert, en elke migratie draait in één transactie met zijn registratie.
export interface Migration {
	name: string;
	sql: string;
}

const LOCK = "vault_sync_migrations";
const BREAKPOINT = "--> statement-breakpoint";

const ENSURE_TABLE = `
IF OBJECT_ID(N'dbo.schema_migrations', N'U') IS NULL
CREATE TABLE dbo.schema_migrations (
	name varchar(200) NOT NULL CONSTRAINT schema_migrations_pkey PRIMARY KEY,
	applied_at datetime2 NOT NULL CONSTRAINT schema_migrations_applied_at_default DEFAULT (SYSUTCDATETIME())
);`;

export function splitStatements(sql: string): string[] {
	return sql
		.split(BREAKPOINT)
		.map((statement) => statement.trim())
		.filter((statement) => statement.length > 0);
}

export async function runMigrations(pool: mssql.ConnectionPool, migrations: readonly Migration[]): Promise<string[]> {
	const transaction = new mssql.Transaction(pool);
	await transaction.begin();
	try {
		const lock = await new mssql.Request(transaction)
			.input("resource", mssql.NVarChar, LOCK)
			.query<{ result: number }>(
				"DECLARE @r int; EXEC @r = sp_getapplock @Resource = @resource, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 30000; SELECT @r AS result;",
			);
		const result = lock.recordset[0]?.result;
		if (result === undefined || result < 0) throw new Error(`Kon de migratielock niet krijgen (sp_getapplock ${String(result)}).`);

		await new mssql.Request(transaction).batch(ENSURE_TABLE);
		const applied = await new mssql.Request(transaction).query<{ name: string }>("SELECT name FROM dbo.schema_migrations");
		const done = new Set(applied.recordset.map((row) => row.name));

		const known = new Set(migrations.map((m) => m.name));
		const unknown = [...done].filter((name) => !known.has(name));
		if (unknown.length > 0) {
			throw new Error(`De database heeft migraties die deze versie van de plugin niet kent (${unknown.join(", ")}). Werk de plugin bij.`);
		}

		const ran: string[] = [];
		for (const migration of migrations) {
			if (done.has(migration.name)) continue;
			for (const statement of splitStatements(migration.sql)) {
				await new mssql.Request(transaction).batch(statement);
			}
			await new mssql.Request(transaction)
				.input("name", mssql.VarChar, migration.name)
				.query("INSERT INTO dbo.schema_migrations (name) VALUES (@name)");
			ran.push(migration.name);
		}
		await transaction.commit();
		return ran;
	} catch (error) {
		await transaction.rollback();
		throw error;
	}
}
