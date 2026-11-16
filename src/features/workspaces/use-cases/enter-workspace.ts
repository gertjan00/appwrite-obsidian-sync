import type { DbExecutor } from "@/db";
import { transaction } from "@/db/transaction";
import { isUniqueViolation } from "@/db/errors";
import { fail, ok, Result } from "@/lib/result";
import { insertDevice } from "../data/device-store";
import { findMemberByName, insertMember, listMemberColors } from "../data/member-store";
import { insertWorkspace } from "../data/workspace-store";
import type { LocalIdentity, WorkspaceId } from "../domain/identity";
import { memberNameSchema, pickMemberColor, workspaceNameSchema } from "../domain/workspace";

export interface EnterInput {
	memberName: string;
	deviceName: string;
}

async function registerDevice(tx: DbExecutor, workspaceId: WorkspaceId, memberName: string, deviceName: string): Promise<LocalIdentity> {
	// dezelfde naam = dezelfde persoon op een ander apparaat
	const existing = await findMemberByName(tx, workspaceId, memberName);
	const memberId = existing
		? existing.id
		: await insertMember(tx, workspaceId, memberName, pickMemberColor(await listMemberColors(tx, workspaceId)));
	const deviceId = await insertDevice(tx, workspaceId, memberId, deviceName);
	return { workspaceId, memberId, deviceId };
}

export async function createWorkspace(input: EnterInput & { workspaceName: string }): Promise<Result<LocalIdentity>> {
	const name = workspaceNameSchema.safeParse(input.workspaceName);
	if (!name.success) return fail(name.error.issues[0]?.message ?? "Ongeldige naam.");
	const member = memberNameSchema.safeParse(input.memberName);
	if (!member.success) return fail(member.error.issues[0]?.message ?? "Ongeldige naam.");

	try {
		const identity = await transaction(async (tx) => {
			const workspaceId = await insertWorkspace(tx, name.data);
			return registerDevice(tx, workspaceId, member.data, input.deviceName);
		});
		return ok(identity);
	} catch (error) {
		if (isUniqueViolation(error)) return fail("Er is al een werkruimte met deze naam.");
		throw error;
	}
}

export async function joinWorkspace(input: EnterInput & { workspaceId: WorkspaceId }): Promise<Result<LocalIdentity>> {
	const member = memberNameSchema.safeParse(input.memberName);
	if (!member.success) return fail(member.error.issues[0]?.message ?? "Ongeldige naam.");

	const identity = await transaction((tx) => registerDevice(tx, input.workspaceId, member.data, input.deviceName));
	return ok(identity);
}
