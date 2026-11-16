import { asc, eq } from "drizzle-orm";
import { DbExecutor, getDb } from "@/db";
import { workspaces } from "@/db/schema";
import type { WorkspaceId } from "../domain/identity";

// De enige tabel zonder werkruimte-scope: je kiest er een werkruimte mee.

export interface WorkspaceSummary {
	id: WorkspaceId;
	name: string;
}

export async function listWorkspaces(): Promise<WorkspaceSummary[]> {
	const rows = await getDb().select({ id: workspaces.id, name: workspaces.name }).from(workspaces).orderBy(asc(workspaces.name));
	return rows.map((row) => ({ id: row.id as WorkspaceId, name: row.name }));
}

export async function findWorkspaceName(id: WorkspaceId): Promise<string | null> {
	const [row] = await getDb().select({ name: workspaces.name }).from(workspaces).where(eq(workspaces.id, id));
	return row ? row.name : null;
}

export async function insertWorkspace(db: DbExecutor, name: string): Promise<WorkspaceId> {
	const [row] = await db.insert(workspaces).output({ id: workspaces.id }).values({ name });
	if (!row) throw new Error("Werkruimte aangemaakt zonder id.");
	return row.id as WorkspaceId;
}
