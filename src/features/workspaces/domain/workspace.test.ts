import { describe, expect, it } from "vitest";
import { MEMBER_COLORS, memberNameSchema, pickMemberColor, workspaceNameSchema } from "./workspace";

describe("pickMemberColor", () => {
	it("geeft de eerste vrije kleur", () => {
		expect(pickMemberColor([])).toBe(MEMBER_COLORS[0]);
		expect(pickMemberColor([MEMBER_COLORS[0]])).toBe(MEMBER_COLORS[1]);
	});

	it("gaat rond als alle kleuren op zijn", () => {
		expect(pickMemberColor([...MEMBER_COLORS])).toBe(MEMBER_COLORS[0]);
	});
});

describe("namen", () => {
	it("trimt en weigert leeg", () => {
		expect(workspaceNameSchema.parse("  Team  ")).toBe("Team");
		expect(memberNameSchema.safeParse("   ").success).toBe(false);
	});
});
