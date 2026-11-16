import { afterAll, beforeAll } from "vitest";
import { closeDatabase, openDatabase } from "@/db";
import { TEST_PREFIX } from "./builders";
import { connectTo, deleteWorkspacesWithPrefix, testDatabaseConfig } from "./test-database";

// Per testbestand: de verbinding van de plugin (src/db) wijst naar de database, en na afloop gaat alles weg wat dit
// bestand maakte (werkruimtes met TEST_PREFIX, uniek per bestand zodat parallelle bestanden elkaar niet raken).
beforeAll(async () => {
	await openDatabase(testDatabaseConfig());
});

afterAll(async () => {
	await closeDatabase();
	const pool = await connectTo(testDatabaseConfig());
	try {
		await deleteWorkspacesWithPrefix(pool, TEST_PREFIX);
	} finally {
		await pool.close();
	}
});
