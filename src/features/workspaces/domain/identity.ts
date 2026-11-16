import { z } from "zod";
import type { Brand } from "@/lib/brand";

export type WorkspaceId = Brand<string, "WorkspaceId">;
export type MemberId = Brand<string, "MemberId">;
export type DeviceId = Brand<string, "DeviceId">;

// Wie dit apparaat is in welke werkruimte. Per apparaat bewaard (Obsidian local storage), niet in data.json:
// .obsidian staat in SharePoint en wordt met collega's gedeeld.
export const localIdentitySchema = z.object({
	workspaceId: z.string().length(36),
	memberId: z.string().length(36),
	deviceId: z.string().length(36),
});

export interface LocalIdentity {
	workspaceId: WorkspaceId;
	memberId: MemberId;
	deviceId: DeviceId;
}

export function parseLocalIdentity(value: unknown): LocalIdentity | null {
	if (value === null) return null;
	const identity = localIdentitySchema.parse(value);
	return {
		workspaceId: identity.workspaceId as WorkspaceId,
		memberId: identity.memberId as MemberId,
		deviceId: identity.deviceId as DeviceId,
	};
}

// Alleen features/workspaces geeft een scope uit (openWorkspace), na te hebben gecontroleerd dat werkruimte,
// lid en apparaat bij elkaar horen. Elke data-functie buiten workspaces neemt hem als eerste argument.
declare const scopeBrand: unique symbol;
export interface WorkspaceScope extends LocalIdentity {
	readonly [scopeBrand]: true;
}

export function issueScope(identity: LocalIdentity): WorkspaceScope {
	return { ...identity } as WorkspaceScope;
}
