import { afterAll, beforeAll } from "vitest";
import { closeDatabase, openDatabase } from "@/db";
import { testDatabaseConfig } from "./test-database";

// Per testbestand: de verbinding van de plugin (src/db) wijst naar de testdatabase.
beforeAll(async () => {
	await openDatabase(testDatabaseConfig());
});

afterAll(async () => {
	await closeDatabase();
});
