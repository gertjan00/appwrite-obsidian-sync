import { App } from "obsidian";
import { connect, disconnect } from "@/features/connection";
import type { PluginSettings } from "@/features/settings";
import {
	createWorkspace,
	joinWorkspace,
	listWorkspaces,
	loadLocalIdentity,
	LocalIdentity,
	OpenWorkspace,
	openWorkspace,
	saveLocalIdentity,
	WorkspaceId,
	WorkspaceSummary,
} from "@/features/workspaces";
import { Result } from "@/lib/result";

export type SessionState =
	| { kind: "not-configured" }
	| { kind: "connecting" }
	| { kind: "failed"; error: string }
	| {
			kind: "connected";
			database: string;
			workspaces: readonly WorkspaceSummary[];
			workspace: OpenWorkspace | null;
			// waarom de bewaarde werkruimte niet geopend kon worden
			workspaceError: string | null;
	  };

export interface SessionHost {
	app: App;
	settings: PluginSettings;
	deviceName: string;
}

// De toestand van de plugin op dit apparaat: verbonden of niet, en in welke werkruimte. De settings-tab en de
// statusbalk luisteren mee (onChange). Verwachte fouten worden state of een Result; onverwachte gooien door
// naar de aanroeper (runAction toont ze).
export class Session {
	private current: SessionState = { kind: "not-configured" };
	private readonly listeners = new Set<() => void>();

	public constructor(private readonly host: SessionHost) {}

	public get state(): SessionState {
		return this.current;
	}

	public onChange(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	private set(state: SessionState): void {
		this.current = state;
		for (const listener of this.listeners) listener();
	}

	public async connect(): Promise<void> {
		this.set({ kind: "connecting" });
		const { settings, app } = this.host;
		const password = settings.connection.passwordSecret ? app.secretStorage.getSecret(settings.connection.passwordSecret) : null;
		try {
			const result = await connect(settings.connection, password);
			if (!result.ok) return this.set({ kind: "failed", error: result.error });
			await this.enter(result.value.database, loadLocalIdentity(app));
		} catch (error) {
			this.set({ kind: "failed", error: error instanceof Error ? error.message : String(error) });
			throw error;
		}
	}

	private async enter(database: string, identity: LocalIdentity | null): Promise<void> {
		const workspaces = await listWorkspaces();
		if (!identity) return this.set({ kind: "connected", database, workspaces, workspace: null, workspaceError: null });
		const opened = await openWorkspace(identity);
		this.set({
			kind: "connected",
			database,
			workspaces,
			workspace: opened.ok ? opened.value : null,
			workspaceError: opened.ok ? null : opened.error,
		});
	}

	private connectedDatabase(): string {
		if (this.current.kind !== "connected") throw new Error("Niet verbonden met de database.");
		return this.current.database;
	}

	public async create(workspaceName: string, memberName: string): Promise<Result<LocalIdentity>> {
		return this.adopt(await createWorkspace({ workspaceName, memberName, deviceName: this.host.deviceName }));
	}

	public async join(workspaceId: WorkspaceId, memberName: string): Promise<Result<LocalIdentity>> {
		return this.adopt(await joinWorkspace({ workspaceId, memberName, deviceName: this.host.deviceName }));
	}

	private async adopt(result: Result<LocalIdentity>): Promise<Result<LocalIdentity>> {
		const database = this.connectedDatabase();
		if (result.ok) {
			saveLocalIdentity(this.host.app, result.value);
			await this.enter(database, result.value);
		}
		return result;
	}

	public async leave(): Promise<void> {
		const database = this.connectedDatabase();
		saveLocalIdentity(this.host.app, null);
		await this.enter(database, null);
	}

	public async close(): Promise<void> {
		await disconnect();
		this.listeners.clear();
	}
}
