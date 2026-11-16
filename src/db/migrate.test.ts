import { describe, expect, it } from "vitest";
import { splitStatements } from "./migrate";
import { migrations } from "./migrations";

describe("splitStatements", () => {
	it("knipt op de breakpoints van drizzle-kit en laat lege stukken weg", () => {
		expect(splitStatements("CREATE A;--> statement-breakpoint\nCREATE B;\n--> statement-breakpoint\n")).toEqual(["CREATE A;", "CREATE B;"]);
	});
});

describe("meegebundelde migraties", () => {
	it("staan op volgorde en hebben unieke namen", () => {
		const names = migrations.map((m) => m.name);
		expect(names).toEqual([...names].sort());
		expect(new Set(names).size).toBe(names.length);
	});
});
