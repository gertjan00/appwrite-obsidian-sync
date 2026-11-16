import { existsSync } from "node:fs";
import mssql from "mssql";
import type { DatabaseConfig } from "@/db";

// De tests draaien op de ontwikkeldatabase uit .env.local (Obsidian). Dat kan zolang alleen de ontwikkelaar erin
// werkt: niets wordt weggegooid, elke test maakt eigen werkruimtes en ruimt die achteraf op (setup.ts).
// Gaat het team de database gebruiken, dan krijgen de tests weer een eigen database (zie roadmap).
function requireEnv(name: string): string {
	if (existsSync(".env.local")) process.loadEnvFile(".env.local");
	const value = process.env[name];
	if (!value) throw new Error(`${name} ontbreekt in .env.local (nodig voor de integratietests).`);
	return value;
}

export function testDatabaseConfig(): DatabaseConfig {
	return {
		server: requireEnv("DB_SERVER"),
		instanceName: null,
		port: null,
		database: requireEnv("DB_NAME"),
		user: requireEnv("DB_USER"),
		password: requireEnv("DB_PASSWORD"),
	};
}

export async function connectTo(config: DatabaseConfig): Promise<mssql.ConnectionPool> {
	return new mssql.ConnectionPool({
		server: config.server,
		database: config.database,
		user: config.user,
		password: config.password,
		options: { encrypt: false, trustServerCertificate: true },
	}).connect();
}

// Alles van de werkruimtes waarvan de naam met `prefix` begint, kinderen eerst. Komt er een tabel bij, zet hem dan
// hier vóór workspaces.
const DELETE_WORKSPACES = `
DECLARE @ids TABLE (id varchar(36));
INSERT INTO @ids SELECT id FROM workspaces WHERE LEFT(name, LEN(@prefix)) = @prefix;
DELETE FROM device_files WHERE workspace_id IN (SELECT id FROM @ids);
DELETE FROM files WHERE workspace_id IN (SELECT id FROM @ids);
DELETE FROM devices WHERE workspace_id IN (SELECT id FROM @ids);
DELETE FROM members WHERE workspace_id IN (SELECT id FROM @ids);
DELETE FROM workspaces WHERE id IN (SELECT id FROM @ids);
`;

export async function deleteWorkspacesWithPrefix(pool: mssql.ConnectionPool, prefix: string): Promise<void> {
	await pool.request().input("prefix", mssql.NVarChar, prefix).batch(DELETE_WORKSPACES);
}
