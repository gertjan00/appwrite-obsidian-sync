import { describe, expect, it } from "vitest";
import { MAX_UNCONFIRMED_DELETES } from "@/features/sync";
import { aWorkspace } from "./builders";
import { device, edit, round, twoDevices, userDeletes } from "./sync-helpers";
import { connectTo, testDatabaseConfig } from "./test-database";

describe("vangnet", () => {
	it(`meer dan ${MAX_UNCONFIRMED_DELETES} verwijderingen wachten op bevestiging, aan beide kanten`, async () => {
		const { a, b } = await twoDevices();
		const paths = Array.from({ length: MAX_UNCONFIRMED_DELETES + 5 }, (_, i) => `Map/${i}.md`);
		for (const path of paths) a.vault.put(path, path);
		a.vault.put("Blijft.md", "x");
		await round(a);
		await round(b);

		for (const path of paths) userDeletes(a, path);
		edit(a, "Blijft.md", "y");
		const held = await round(a);
		expect(held.held).toBe(paths.length);
		await round(b);
		expect(b.vault.text("Blijft.md")).toBe("y"); // de rest van de ronde ging gewoon door
		expect(b.vault.paths()).toHaveLength(paths.length + 1); // nog niets weg

		a.engine.confirmDeletes();
		expect((await round(a)).held).toBe(0);
		expect((await round(b)).held).toBe(paths.length); // ook Bram moet bevestigen
		expect(b.vault.trashed).toEqual([]);

		b.engine.confirmDeletes();
		await round(b);
		expect(b.vault.trashed.sort()).toEqual([...paths].sort());
	});

	it("bestanden die buiten Obsidian om verdwijnen (half gesyncte vault) worden niet massaal verwijderd", async () => {
		const { a, b } = await twoDevices();
		const paths = Array.from({ length: 20 }, (_, i) => `Map/${i}.md`);
		for (const path of paths) a.vault.put(path, path);
		await round(a);
		await round(b);
		for (const path of paths) b.vault.remove(path);
		b.restart();
		expect((await round(b)).held).toBe(20);
		await round(a);
		expect(a.vault.trashed).toEqual([]);
		expect(a.vault.paths()).toHaveLength(20);
	});

	it("een geleegde database verwijdert lokaal niets: de vault vult hem opnieuw", async () => {
		const { a, b } = await twoDevices();
		for (const path of ["1.md", "2.md", "3.md"]) a.vault.put(path, path);
		await round(a);
		await round(b);

		// wat een beheerder zou doen om "even op te ruimen": alle bestanden en sync-standen van de werkruimte weg
		const pool = await connectTo(testDatabaseConfig());
		try {
			await pool
				.request()
				.input("workspace", a.workspaceId)
				.batch("DELETE FROM device_files WHERE workspace_id = @workspace; DELETE FROM files WHERE workspace_id = @workspace;");
		} finally {
			await pool.close();
		}

		// zowel een lopende sync als een herstart
		await round(b);
		b.restart();
		await round(b);
		a.restart();
		await round(a);
		expect(a.vault.trashed).toEqual([]);
		expect(b.vault.trashed).toEqual([]);
		expect(a.vault.paths()).toEqual(["1.md", "2.md", "3.md"]);
		expect(b.vault.paths()).toEqual(["1.md", "2.md", "3.md"]);
	});

	it("een andere werkruimte ziet de bestanden niet", async () => {
		const { a } = await twoDevices();
		a.vault.put("Geheim.md", "alleen hier");
		await round(a);
		const other = await device(await aWorkspace("Iemand anders"), "Iemand anders");
		await round(other);
		expect(other.vault.paths()).toEqual([]);
	});
});
