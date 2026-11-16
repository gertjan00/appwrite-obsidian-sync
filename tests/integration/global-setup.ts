import { runMigrations } from "@/db/migrate";
import { migrations } from "@/db/migrations";
import { connectTo, dropAllTables, ensureDatabase, testDatabaseConfig } from "./test-database";

// Eén keer per run: database aanmaken als hij ontbreekt, alle tabellen weg en de migraties opnieuw (via dezelfde
// migrator als de plugin). Bij dit kleine schema is dat sneller dan bijhouden wat er veranderd is.
export default async function setup(): Promise<void> {
	const started = Date.now();
	const config = testDatabaseConfig();
	await ensureDatabase(config);
	const pool = await connectTo(config, config.database);
	try {
		await dropAllTables(pool);
		await runMigrations(pool, migrations);
	} finally {
		await pool.close();
	}
	console.log(`Testdatabase ${config.database} klaar in ${Date.now() - started} ms`);
}
