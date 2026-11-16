import { describe, expect, it } from "vitest";
import { connect } from "@/features/connection";
import { runMigrations } from "@/db/migrate";
import { migrations } from "@/db/migrations";
import { connectTo, testDatabaseConfig } from "./test-database";

const config = testDatabaseConfig();
const settings = { server: config.server, port: null, database: config.database, user: config.user, passwordSecret: "geheim" };

describe("verbinden", () => {
	it("verbindt en heeft niets te migreren als de database bij is", async () => {
		const result = await connect(settings, config.password);
		expect(result).toEqual({ ok: true, value: { database: config.database, migrated: [] } });
	});

	it("een fout wachtwoord is een melding, geen crash", async () => {
		const result = await connect(settings, "fout-wachtwoord");
		expect(result).toEqual({ ok: false, error: "Inloggen mislukt. Controleer gebruiker, wachtwoord en database." });
	});

	it("zonder wachtwoord op dit apparaat verbindt hij niet", async () => {
		expect(await connect(settings, null)).toEqual({ ok: false, error: "Wachtwoord ontbreekt op dit apparaat." });
	});
});

describe("migraties", () => {
	it("twee apparaten tegelijk migreren zonder fout", async () => {
		const pools = await Promise.all([connectTo(config, config.database), connectTo(config, config.database)]);
		try {
			const ran = await Promise.all(pools.map((pool) => runMigrations(pool, migrations)));
			expect(ran).toEqual([[], []]);
		} finally {
			await Promise.all(pools.map((pool) => pool.close()));
		}
	});
});
