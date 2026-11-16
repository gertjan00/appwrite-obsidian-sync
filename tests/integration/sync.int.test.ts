import { describe, expect, it } from "vitest";
import { edit, round, twoDevices, userDeletes } from "./sync-helpers";

describe("heen en terug", () => {
	it("een nieuw bestand komt bij het andere apparaat, een bewerking ook", async () => {
		const { a, b } = await twoDevices();
		a.vault.put("Notities/Welkom.md", "# Welkom");
		await round(a);
		await round(b);
		expect(b.vault.text("Notities/Welkom.md")).toBe("# Welkom");

		edit(b, "Notities/Welkom.md", "# Welkom\nNieuw");
		await round(b);
		await round(a);
		expect(a.vault.text("Notities/Welkom.md")).toBe("# Welkom\nNieuw");

		// en nog een ronde verandert niets meer (geen echo)
		expect((await round(a)).changed).toBe(0);
		expect((await round(b)).changed).toBe(0);
	});

	it("binaire bestanden en tekst in een andere codering komen byte voor byte over", async () => {
		const { a, b } = await twoDevices();
		const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 255, 1, 2]);
		const latin1 = new Uint8Array([0x63, 0x61, 0x66, 0xe9]);
		a.vault.putBytes("Bijlagen/plaatje.png", png);
		a.vault.putBytes("Oud.md", latin1);
		a.vault.put("Emoji 🐟.md", "﻿é\r\n");
		await round(a);
		await round(b);
		expect(b.vault.bytes("Bijlagen/plaatje.png")).toEqual(png);
		expect(b.vault.bytes("Oud.md")).toEqual(latin1);
		expect(b.vault.bytes("Emoji 🐟.md")).toEqual(a.vault.bytes("Emoji 🐟.md"));
	});

	it("een verwijdering gaat naar de prullenbak van het andere apparaat", async () => {
		const { a, b } = await twoDevices();
		a.vault.put("Weg.md", "x");
		await round(a);
		await round(b);
		userDeletes(a, "Weg.md");
		await round(a);
		await round(b);
		expect(b.vault.exists("Weg.md")).toBe(false);
		expect(b.vault.trashed).toEqual(["Weg.md"]);
	});

	it("hernoemen is weg op het oude pad en nieuw op het nieuwe", async () => {
		const { a, b } = await twoDevices();
		a.vault.put("Oud.md", "inhoud");
		await round(a);
		await round(b);
		a.vault.remove("Oud.md");
		a.vault.put("Nieuw.md", "inhoud");
		a.engine.markDirty("Oud.md");
		a.engine.markDirty("Nieuw.md");
		await round(a);
		await round(b);
		expect(b.vault.paths()).toEqual(["Nieuw.md"]);
		expect(b.vault.trashed).toEqual(["Oud.md"]);
	});
});

describe("bij twijfel wint bewaren", () => {
	it("een bewerking wint van een verwijdering", async () => {
		const { a, b } = await twoDevices();
		a.vault.put("Plan.md", "v1");
		await round(a);
		await round(b);
		userDeletes(a, "Plan.md");
		edit(b, "Plan.md", "v2 van Bram");
		await round(a); // tombstone
		await round(b); // Bram bewerkte: terugzetten
		await round(a);
		expect(a.vault.text("Plan.md")).toBe("v2 van Bram");
		expect(b.vault.trashed).toEqual([]);
	});

	it("twee verschillende bewerkingen: beide blijven bestaan", async () => {
		const { a, b } = await twoDevices();
		a.vault.put("Plan.md", "v1");
		await round(a);
		await round(b);
		edit(a, "Plan.md", "versie Anna");
		edit(b, "Plan.md", "versie Bram");
		await round(a);
		const report = await round(b);
		const copy = "Plan (conflict Bram 2026-11-16 0904).md";
		expect(report.conflicts).toEqual([{ path: "Plan.md", copy }]);
		expect(b.vault.text("Plan.md")).toBe("versie Anna");
		expect(b.vault.text(copy)).toBe("versie Bram");
		await round(b); // de kopie gaat als nieuw bestand mee
		await round(a);
		expect(a.vault.text(copy)).toBe("versie Bram");
	});

	it("een nieuw apparaat met een eigen versie van een bestand verwijdert niets en maakt een kopie", async () => {
		const { a, b } = await twoDevices();
		a.vault.put("Gedeeld.md", "van Anna");
		await round(a);
		b.vault.put("Gedeeld.md", "van Bram");
		b.vault.put("Alleen Bram.md", "b");
		await round(b);
		expect(b.vault.trashed).toEqual([]);
		expect(b.vault.text("Gedeeld.md")).toBe("van Anna");
		expect(b.vault.text("Gedeeld (conflict Bram 2026-11-16 0904).md")).toBe("van Bram");
		await round(b);
		await round(a);
		expect(a.vault.text("Alleen Bram.md")).toBe("b");
	});
});
