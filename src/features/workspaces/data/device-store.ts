import { and, eq, sql } from "drizzle-orm";
import { DbExecutor, getDb } from "@/db";
import { devices, members, workspaces } from "@/db/schema";
import type { DeviceId, LocalIdentity, MemberId, WorkspaceId } from "../domain/identity";

export async function insertDevice(db: DbExecutor, workspaceId: WorkspaceId, memberId: MemberId, name: string): Promise<DeviceId> {
	const [row] = await db.insert(devices).output({ id: devices.id }).values({ workspaceId, memberId, name });
	if (!row) throw new Error("Apparaat aangemaakt zonder id.");
	return row.id as DeviceId;
}

export interface IdentityDetails {
	workspaceName: string;
	memberName: string;
	memberColor: string;
}

// Controleert in één query dat apparaat, lid en werkruimte bestaan en bij elkaar horen.
export async function findIdentity(identity: LocalIdentity): Promise<IdentityDetails | null> {
	const [row] = await getDb()
		.select({ workspaceName: workspaces.name, memberName: members.name, memberColor: members.color })
		.from(devices)
		.innerJoin(members, eq(members.id, devices.memberId))
		.innerJoin(workspaces, eq(workspaces.id, devices.workspaceId))
		.where(
			and(
				eq(devices.id, identity.deviceId),
				eq(devices.memberId, identity.memberId),
				eq(devices.workspaceId, identity.workspaceId),
				eq(members.workspaceId, identity.workspaceId),
			),
		);
	return row ?? null;
}

export async function touchDevice(deviceId: DeviceId): Promise<void> {
	await getDb().update(devices).set({ lastSeenAt: sql`SYSUTCDATETIME()` }).where(eq(devices.id, deviceId));
}
