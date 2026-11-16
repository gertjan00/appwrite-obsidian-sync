import { and, asc, eq } from "drizzle-orm";
import { DbExecutor, getDb } from "@/db";
import { members } from "@/db/schema";
import type { MemberId, WorkspaceId, WorkspaceScope } from "../domain/identity";

export interface Member {
	id: MemberId;
	name: string;
	color: string;
}

function toMember(row: { id: string; name: string; color: string }): Member {
	return { id: row.id as MemberId, name: row.name, color: row.color };
}

const memberColumns = { id: members.id, name: members.name, color: members.color };

export async function listMembers(scope: WorkspaceScope): Promise<Member[]> {
	const rows = await getDb()
		.select(memberColumns)
		.from(members)
		.where(eq(members.workspaceId, scope.workspaceId))
		.orderBy(asc(members.name));
	return rows.map(toMember);
}

// ---- voor het uitgeven van een scope (alleen binnen workspaces) ----------------------

export async function listMemberColors(db: DbExecutor, workspaceId: WorkspaceId): Promise<string[]> {
	const rows = await db.select({ color: members.color }).from(members).where(eq(members.workspaceId, workspaceId));
	return rows.map((row) => row.color);
}

export async function findMemberByName(db: DbExecutor, workspaceId: WorkspaceId, name: string): Promise<Member | null> {
	const [row] = await db
		.select(memberColumns)
		.from(members)
		.where(and(eq(members.workspaceId, workspaceId), eq(members.name, name)));
	return row ? toMember(row) : null;
}

export async function insertMember(db: DbExecutor, workspaceId: WorkspaceId, name: string, color: string): Promise<MemberId> {
	const [row] = await db.insert(members).output({ id: members.id }).values({ workspaceId, name, color });
	if (!row) throw new Error("Lid aangemaakt zonder id.");
	return row.id as MemberId;
}
