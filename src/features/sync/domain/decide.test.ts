import { describe, expect, it } from "vitest";
import { Action, decide } from "./decide";

const r = (checksum: string | null, version = 2n) => ({ checksum, version });
const b = (checksum: string | null, version = 1n) => ({ checksum, version });
const kind = (action: Action) => action.kind;

describe("zonder basis (nooit gesynct op dit apparaat)", () => {
	it.each([
		["nieuw lokaal bestand", "A", null, "upload"],
		["alleen in de database", null, r("A"), "download"],
		["aan beide kanten gelijk", "A", r("A"), "record"],
		["aan beide kanten anders", "A", r("B"), "conflict"],
		["lokaal, in de database verwijderd: terugzetten", "A", r(null), "upload"],
		["nergens", null, r(null), "none"],
		["nergens, geen rij", null, null, "none"],
	] as const)("%s", (_, local, remote, expected) => {
		expect(kind(decide(local, remote, null))).toBe(expected);
	});

	it("verwijdert zonder basis nooit iets", () => {
		for (const local of ["A", null]) {
			for (const remote of [r("A"), r("B"), r(null), null]) {
				expect(["delete-local", "delete-remote"]).not.toContain(kind(decide(local, remote, null)));
			}
		}
	});
});

describe("met basis", () => {
	it.each([
		["niets veranderd", "A", r("A", 1n), b("A"), "none"],
		["zelfde inhoud, nieuwe versie", "A", r("A", 2n), b("A"), "record"],
		["lokaal bewerkt", "B", r("A", 1n), b("A"), "upload"],
		["lokaal verwijderd", null, r("A", 1n), b("A"), "delete-remote"],
		["remote bewerkt", "A", r("B"), b("A"), "download"],
		["remote verwijderd, lokaal onveranderd", "A", r(null), b("A"), "delete-local"],
		["remote verwijderd, lokaal bewerkt: bewerking wint", "B", r(null), b("A"), "upload"],
		["lokaal verwijderd, remote bewerkt: bewerking wint", null, r("B"), b("A"), "download"],
		["beide verwijderd", null, r(null), b("A"), "record"],
		["beide hetzelfde bewerkt", "B", r("B"), b("A"), "record"],
		["beide anders bewerkt", "B", r("C"), b("A"), "conflict"],
		["na verwijderen opnieuw aangemaakt in de database", null, r("B"), b(null), "download"],
		["na verwijderen lokaal opnieuw aangemaakt", "B", r(null, 1n), b(null), "upload"],
	] as const)("%s", (_, local, remote, base, expected) => {
		expect(kind(decide(local, remote, base))).toBe(expected);
	});

	it("een verdwenen rij is een anomalie, geen verwijdering", () => {
		expect(kind(decide("A", null, b("A")))).toBe("anomaly");
		expect(kind(decide(null, null, b("A")))).toBe("anomaly");
	});

	it("verwijdert lokaal alleen bij een tombstone en een onveranderd lokaal bestand", () => {
		const locals = ["A", "B", null];
		const remotes = [r("A"), r("B"), r("C"), r(null), null];
		const bases = [b("A"), b(null)];
		for (const local of locals)
			for (const remote of remotes)
				for (const base of bases) {
					if (kind(decide(local, remote, base)) !== "delete-local") continue;
					expect(remote?.checksum).toBeNull();
					expect(local).toBe(base.checksum);
					expect(local).not.toBeNull();
				}
	});
});
