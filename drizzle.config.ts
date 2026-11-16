import { defineConfig } from "drizzle-kit";

// Alleen voor `npm run db:generate`: maakt een migratie uit het schema. Er is geen `push`: de plugin past de
// migraties zelf toe bij het verbinden (src/db/migrate.ts), en de integratietests doen hetzelfde. Zo loopt elke
// database, ook die van de gebruikers, via precies dezelfde weg.
export default defineConfig({
	schema: "./src/db/schema/index.ts",
	out: "./src/db/migrations",
	dialect: "mssql",
	verbose: true,
});
