import { randomUUID } from "node:crypto";
import { createWorkspace, joinWorkspace, LocalIdentity, openWorkspace, WorkspaceId, WorkspaceScope } from "@/features/workspaces";

// Elke test maakt zijn eigen werkruimte met een unieke naam, zodat testbestanden parallel draaien en niets
// van elkaar zien.
export function uniqueName(prefix: string): string {
	return `${prefix} ${randomUUID().slice(0, 8)}`;
}

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
	if (!result.ok) throw new Error(`Verwacht ok, kreeg: ${result.error}`);
	return result.value;
}

export async function aWorkspace(memberName = "Anna", deviceName = "PC-ANNA"): Promise<LocalIdentity> {
	return unwrap(await createWorkspace({ workspaceName: uniqueName("Werkruimte"), memberName, deviceName }));
}

export async function aDeviceIn(workspaceId: WorkspaceId, memberName: string, deviceName = "PC-2"): Promise<LocalIdentity> {
	return unwrap(await joinWorkspace({ workspaceId, memberName, deviceName }));
}

export async function scopeOf(identity: LocalIdentity): Promise<WorkspaceScope> {
	return unwrap(await openWorkspace(identity)).scope;
}
