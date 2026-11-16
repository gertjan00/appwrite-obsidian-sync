import { describe, expect, it } from "vitest";
import { connectionErrorMessage, connectionSettingsSchema, parsePort, parseServer } from "./connection-settings";

describe("parseServer", () => {
	it("leest host en benoemde instantie", () => {
		expect(parseServer("sql01")).toEqual({ host: "sql01", instanceName: null });
		expect(parseServer(" sql01\\SQLEXPRESS ")).toEqual({ host: "sql01", instanceName: "SQLEXPRESS" });
	});

	it("weigert een leeg of dubbel pad", () => {
		expect(() => parseServer("")).toThrow();
		expect(() => parseServer("a\\b\\c")).toThrow();
	});
});

describe("parsePort", () => {
	it("leeg is de standaardpoort, anders een geldig nummer", () => {
		expect(parsePort("")).toBeNull();
		expect(parsePort("1433")).toBe(1433);
		expect(parsePort("0")).toBe("invalid");
		expect(parsePort("14a")).toBe("invalid");
	});
});

describe("connectionSettingsSchema", () => {
	it("geeft per ontbrekend veld een melding", () => {
		const result = connectionSettingsSchema.safeParse({ server: " ", port: null, database: "db", user: "u", passwordSecret: "s" });
		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.message).toBe("Vul de server in.");
	});
});

describe("connectionErrorMessage", () => {
	it("vertaalt bekende codes en laat onbekende gaan", () => {
		expect(connectionErrorMessage("ELOGIN")).toMatch(/Inloggen mislukt/);
		expect(connectionErrorMessage("EOTHER")).toBeNull();
		expect(connectionErrorMessage(undefined)).toBeNull();
	});
});
