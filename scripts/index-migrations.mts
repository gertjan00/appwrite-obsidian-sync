// Na `drizzle-kit generate`: zet alle migraties uit src/db/migrations/<map>/migration.sql in één TypeScript-bestand,
// zodat ze in main.js meegebundeld worden (de plugin kan geen losse bestanden uit zijn eigen map lezen op elke
// installatie) en de tests precies dezelfde lijst gebruiken. Draai het via `npm run db:generate`.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DIR = "src/db/migrations";
const OUT = join(DIR, "index.ts");

const names = readdirSync(DIR, { withFileTypes: true })
	.filter((entry) => entry.isDirectory())
	.map((entry) => entry.name)
	.sort();

const migrations = names.map((name) => {
	const file = join(DIR, name, "migration.sql");
	if (!existsSync(file)) throw new Error(`Migratie ${name} heeft geen migration.sql.`);
	return { name, sql: readFileSync(file, "utf8") };
});

const body = migrations.map((m) => `\t{ name: ${JSON.stringify(m.name)}, sql: ${JSON.stringify(m.sql)} },`).join("\n");

writeFileSync(
	OUT,
	`// GEGENEREERD door scripts/index-migrations.mts (npm run db:generate). Niet met de hand aanpassen.\n` +
		`import type { Migration } from "../migrate";\n\n` +
		`export const migrations: readonly Migration[] = [\n${body}\n];\n`,
);
console.log(`${migrations.length} migratie(s) in ${OUT}`);
