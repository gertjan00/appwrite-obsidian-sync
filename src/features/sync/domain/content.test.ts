import { describe, expect, it } from "vitest";
import { conflictPath } from "./conflict-name";
import { extensionOf, toBytes, toStoredContent } from "./content";

const bytes = (...values: number[]) => new Uint8Array(values);

describe("toStoredContent", () => {
	it("slaat geldige UTF-8 in een tekstbestand op als tekst, en terug geeft dezelfde bytes", () => {
		const original = new TextEncoder().encode("﻿Kop\r\nmet é en emoji 🐟");
		const stored = toStoredContent("Map/Notitie.md", original);
		expect(stored.kind).toBe("text");
		expect(toBytes(stored)).toEqual(original);
	});

	it("slaat een .md in een andere codering op als binair, ongewijzigd", () => {
		const latin1 = bytes(0x63, 0x61, 0x66, 0xe9); // "café" in Windows-1252
		const stored = toStoredContent("Oud.md", latin1);
		expect(stored).toEqual({ kind: "binary", bytes: latin1 });
	});

	it("slaat afbeeldingen altijd binair op", () => {
		expect(toStoredContent("a/b.png", bytes(1, 2, 3)).kind).toBe("binary");
	});

	it("extensie zonder punt in mapnaam", () => {
		expect(extensionOf("map.v2/README")).toBe("");
		expect(extensionOf("a/.hidden")).toBe("");
		expect(extensionOf("a/b.MD")).toBe("md");
	});
});

describe("conflictPath", () => {
	const at = new Date(2026, 10, 16, 9, 4);
	it("zet naam en tijd voor de extensie en telt door bij een bestaande naam", () => {
		expect(conflictPath("Map/Notitie.md", "Gert Jan", at, () => false)).toBe("Map/Notitie (conflict Gert Jan 2026-11-16 0904).md");
		const taken = new Set(["Map/Notitie (conflict Gert Jan 2026-11-16 0904).md"]);
		expect(conflictPath("Map/Notitie.md", "Gert Jan", at, (p) => taken.has(p))).toBe("Map/Notitie (conflict Gert Jan 2026-11-16 0904) 2.md");
	});

	it("haalt tekens weg die niet in een bestandsnaam mogen", () => {
		expect(conflictPath("x", "a/b:c", at, () => false)).toBe("x (conflict abc 2026-11-16 0904)");
	});
});
