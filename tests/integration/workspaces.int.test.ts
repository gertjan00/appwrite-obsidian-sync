import { describe, expect, it } from "vitest";
import { createWorkspace, listMembers, listWorkspaces, openWorkspace } from "@/features/workspaces";
import { aDeviceIn, aWorkspace, scopeOf, uniqueName } from "./builders";

describe("werkruimte maken en openen", () => {
	it("geeft een scope met de namen van werkruimte en lid", async () => {
		const identity = await aWorkspace("Anna");
		const opened = await openWorkspace(identity);
		expect(opened.ok).toBe(true);
		if (!opened.ok) return;
		expect(opened.value.memberName).toBe("Anna");
		expect(opened.value.scope.workspaceId).toBe(identity.workspaceId);
		expect((await listWorkspaces()).map((w) => w.id)).toContain(identity.workspaceId);
	});

	it("weigert een naam die al bestaat", async () => {
		const name = uniqueName("Dubbel");
		expect((await createWorkspace({ workspaceName: name, memberName: "A", deviceName: "X" })).ok).toBe(true);
		const second = await createWorkspace({ workspaceName: name, memberName: "B", deviceName: "Y" });
		expect(second).toEqual({ ok: false, error: "Er is al een werkruimte met deze naam." });
	});
});

describe("meedoen", () => {
	it("dezelfde naam is hetzelfde lid op een nieuw apparaat, een andere naam krijgt een andere kleur", async () => {
		const anna = await aWorkspace("Anna");
		const annaLaptop = await aDeviceIn(anna.workspaceId, "anna", "LAPTOP-ANNA");
		const bram = await aDeviceIn(anna.workspaceId, "Bram");

		expect(annaLaptop.memberId).toBe(anna.memberId);
		expect(annaLaptop.deviceId).not.toBe(anna.deviceId);

		const members = await listMembers(await scopeOf(bram));
		expect(members.map((m) => m.name)).toEqual(["Anna", "Bram"]);
		expect(members[0]?.color).not.toBe(members[1]?.color);
	});
});

describe("werkruimte-scope", () => {
	it("een scope van A ziet de leden van B niet", async () => {
		const a = await aWorkspace("Alleen-in-A");
		const b = await aWorkspace("Alleen-in-B");
		const namesInA = (await listMembers(await scopeOf(a))).map((m) => m.name);
		expect(namesInA).toEqual(["Alleen-in-A"]);
		expect(namesInA).not.toContain("Alleen-in-B");
		expect(b.workspaceId).not.toBe(a.workspaceId);
	});

	it("een apparaat van A opent werkruimte B niet", async () => {
		const a = await aWorkspace();
		const b = await aWorkspace();
		const opened = await openWorkspace({ ...a, workspaceId: b.workspaceId });
		expect(opened.ok).toBe(false);
	});
});
