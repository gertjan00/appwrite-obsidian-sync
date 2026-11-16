import { runMigrations } from "@/db/migrate";
import { migrations } from "@/db/migrations";
import { connectTo, testDatabaseConfig } from "./test-database";

// Eén keer per run: ontbrekende migraties toepassen, precies zoals de plugin bij het verbinden doet. Er wordt niets
// weggegooid; de tests ruimen hun eigen werkruimtes op (setup.ts).
export default async function setup(): Promise<void> {
	const started = Date.now();
	const config = testDatabaseConfig();
	const pool = await connectTo(config);
	try {
		const ran = await runMigrations(pool, migrations);
		const note = ran.length > 0 ? `, migraties: ${ran.join(", ")}` : "";
		console.log(`Database ${config.database} klaar in ${Date.now() - started} ms${note}`);
	} finally {
		await pool.close();
	}
}
