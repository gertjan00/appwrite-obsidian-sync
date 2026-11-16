import { drizzle } from "drizzle-orm/node-mssql";
import mssql from "mssql";
import { runMigrations } from "./migrate";
import { migrations } from "./migrations";
import * as schema from "./schema";

// De ene databaseverbinding van de plugin. Alleen importeren vanuit features/*/data en src/db/*.
// features/connection opent hem (openDatabase) met de instellingen; data-functies halen hem met getDb().
//
// Geen globale mssql.map.register(String, VarChar) zoals in go-agreed: paden en inhoud zijn nvarchar en
// moeten unicode blijven. Ids zijn varchar(36); bij deze aantallen kost de impliciete conversie niets merkbaars.

export interface DatabaseConfig {
	server: string;
	// benoemde instantie (SERVER\INSTANTIE); dan geen poort, SQL Browser zoekt hem op
	instanceName: string | null;
	port: number | null;
	database: string;
	user: string;
	password: string;
}

function createDb(pool: mssql.ConnectionPool) {
	return drizzle({ client: pool, schema });
}

export type Database = ReturnType<typeof createDb>;
export type DbTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
// De verbinding of een transactie: data-functies die in een grotere transactie moeten meedraaien nemen dit.
export type DbExecutor = Database | DbTransaction;

let current: { pool: mssql.ConnectionPool; db: Database } | null = null;

function poolConfig(config: DatabaseConfig): mssql.config {
	return {
		server: config.server,
		database: config.database,
		user: config.user,
		password: config.password,
		...(config.port === null ? {} : { port: config.port }),
		connectionTimeout: 10_000,
		requestTimeout: 30_000,
		options: {
			encrypt: false,
			trustServerCertificate: true,
			...(config.instanceName === null ? {} : { instanceName: config.instanceName }),
		},
	};
}

// Verbindt, past ontbrekende migraties toe en maakt dit de verbinding van de plugin. Een vorige verbinding
// wordt pas gesloten als de nieuwe staat. Gooit de mssql-fout als het niet lukt (de aanroeper vertaalt hem).
export async function openDatabase(config: DatabaseConfig): Promise<{ migrated: string[] }> {
	const pool = await new mssql.ConnectionPool(poolConfig(config)).connect();
	try {
		const migrated = await runMigrations(pool, migrations);
		const previous = current;
		current = { pool, db: createDb(pool) };
		if (previous) await previous.pool.close();
		return { migrated };
	} catch (error) {
		await pool.close();
		throw error;
	}
}

export function getDb(): Database {
	if (!current) throw new Error("Geen databaseverbinding: verbind eerst via de instellingen.");
	return current.db;
}

export function isDatabaseOpen(): boolean {
	return current !== null;
}

export async function closeDatabase(): Promise<void> {
	const previous = current;
	current = null;
	if (previous) await previous.pool.close();
}
