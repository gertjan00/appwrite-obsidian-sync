import { existsSync } from "node:fs";
import mssql from "mssql";
import type { DatabaseConfig } from "@/db";

// De testdatabase: <DB_NAME>_test op de server uit .env.local. Weigert alles wat niet op _test eindigt, zodat een
// test nooit de ontwikkeldatabase raakt.
function requireEnv(name: string): string {
	if (existsSync(".env.local")) process.loadEnvFile(".env.local");
	const value = process.env[name];
	if (!value) throw new Error(`${name} ontbreekt in .env.local (nodig voor de integratietests).`);
	return value;
}

export function testDatabaseConfig(): DatabaseConfig {
	const database = `${requireEnv("DB_NAME")}_test`;
	if (!database.endsWith("_test")) throw new Error(`Weiger ${database}: integratietests draaien alleen op een _test-database.`);
	return {
		server: requireEnv("DB_SERVER"),
		instanceName: null,
		port: null,
		database,
		user: requireEnv("DB_USER"),
		password: requireEnv("DB_PASSWORD"),
	};
}

export async function connectTo(config: DatabaseConfig, database: string): Promise<mssql.ConnectionPool> {
	return new mssql.ConnectionPool({
		server: config.server,
		database,
		user: config.user,
		password: config.password,
		options: { encrypt: false, trustServerCertificate: true },
	}).connect();
}

function quoteName(name: string): string {
	if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`Ongeldige databasenaam: ${name}`);
	return `[${name}]`;
}

// Maakt de database aan als hij ontbreekt (DB_USER heeft daarvoor eenmalig de serverrol dbcreator nodig).
export async function ensureDatabase(config: DatabaseConfig): Promise<void> {
	const pool = await connectTo(config, "master");
	try {
		const { recordset } = await pool
			.request()
			.input("name", mssql.NVarChar, config.database)
			.query<{ id: number | null }>("SELECT DB_ID(@name) AS id");
		if (recordset[0]?.id !== null) return;
		await pool.request().batch(`CREATE DATABASE ${quoteName(config.database)}`);
		await pool.request().batch(`ALTER DATABASE ${quoteName(config.database)} SET READ_COMMITTED_SNAPSHOT ON`);
	} finally {
		await pool.close();
	}
}

// Alle foreign keys eerst, dan alle tabellen (zoals go-agreed): de volgorde maakt dan niet uit.
const DROP_ALL_TABLES = `
DECLARE @sql nvarchar(max) = N'';
SELECT @sql += N'ALTER TABLE ' + QUOTENAME(s.name) + N'.' + QUOTENAME(t.name) + N' DROP CONSTRAINT ' + QUOTENAME(f.name) + N';'
FROM sys.foreign_keys f JOIN sys.tables t ON f.parent_object_id = t.object_id JOIN sys.schemas s ON t.schema_id = s.schema_id;
SELECT @sql += N'DROP TABLE ' + QUOTENAME(s.name) + N'.' + QUOTENAME(t.name) + N';'
FROM sys.tables t JOIN sys.schemas s ON t.schema_id = s.schema_id;
EXEC sp_executesql @sql;
SELECT COUNT(*) AS remaining FROM sys.tables;
`;

export async function dropAllTables(pool: mssql.ConnectionPool): Promise<void> {
	const { recordset } = await pool.request().query<{ remaining: number }>(DROP_ALL_TABLES);
	if (recordset[0]?.remaining !== 0) throw new Error("Na het droppen staan er nog tabellen.");
}
