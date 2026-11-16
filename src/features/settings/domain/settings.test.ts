import { describe, expect, it } from "vitest";
import { isConnectionFilledIn, parseSettings } from "./settings";

describe("parseSettings", () => {
	it("vult standaardwaarden in en laat oude Appwrite-sleutels vallen", () => {
		const settings = parseSettings({ appwriteEndpoint: "https://x/v1", loggedIn: true });
		expect(settings).toEqual({ connection: { server: "", port: null, database: "", user: "", passwordSecret: "" } });
	});

	it("leest een lege data.json", () => {
		expect(isConnectionFilledIn(parseSettings(null))).toBe(false);
	});

	it("weigert een kapotte waarde", () => {
		expect(() => parseSettings({ connection: { port: "abc" } })).toThrow();
	});
});
