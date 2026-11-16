import { fail, ok, Result } from "@/lib/result";
import { findIdentity, touchDevice } from "../data/device-store";
import { issueScope, LocalIdentity, WorkspaceScope } from "../domain/identity";

export interface OpenWorkspace {
	scope: WorkspaceScope;
	workspaceName: string;
	memberName: string;
	memberColor: string;
}

// Controleert dat het bewaarde apparaat nog bij de werkruimte hoort en geeft dan de scope uit.
export async function openWorkspace(identity: LocalIdentity): Promise<Result<OpenWorkspace>> {
	const details = await findIdentity(identity);
	if (!details) return fail("Dit apparaat hoort niet bij een werkruimte in deze database. Kies een werkruimte.");
	await touchDevice(identity.deviceId);
	return ok({ scope: issueScope(identity), ...details });
}
