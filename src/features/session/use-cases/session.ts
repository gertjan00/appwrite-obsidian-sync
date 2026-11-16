import { App } from "obsidian";
import { connect, disconnect } from "@/features/connection";
import type { PluginSettings } from "@/features/settings";
import { loadSyncEnabled, saveSyncEnabled, SyncController, SyncEvents, SyncStatus, VaultPort } from "@/features/sync";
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
	vault: VaultPort;
	syncEvents: SyncEvents;
}

// De toestand van de plugin op dit apparaat: verbonden of niet, in welke werkruimte, en of de sync draait. De settings-tab en de
// statusbalk luisteren mee (onChange). Verwachte fouten worden state of een Result; onverwachte gooien door
// naar de aanroeper (runAction toont ze).
export class Session {
	private current: SessionState = { kind: "not-configured" };
	private readonly listeners = new Set<() => void>();
	private sync: SyncController | null = null;
	private enabled: boolean;

	public constructor(private readonly host: SessionHost) {
		this.enabled = loadSyncEnabled(host.app);
	}

	public get state(): SessionState {
		return this.current;
	}

	public onChange(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	private set(state: SessionState): void {
		this.current = state;
		this.updateSync();
		this.notify();
	}

	private notify(): void {
		for (const listener of this.listeners) listener();
	}

	// ---- sync -----------------------------------------------------------------

	public get syncEnabled(): boolean {
		return this.enabled;
	}

	// null = sync draait niet (uit, of geen open werkruimte)
	public get syncStatus(): SyncStatus | null {
		return this.sync ? this.sync.status : null;
	}

	public async setSyncEnabled(enabled: boolean): Promise<void> {
		this.enabled = enabled;
		saveSyncEnabled(this.host.app, enabled);
		this.updateSync();
		this.notify();
		await this.syncTick();
	}

	// De sync draait precies zolang er een open werkruimte is en hij op dit apparaat aan staat.
	private updateSync(): void {
		const workspace = this.current.kind === "connected" ? this.current.workspace : null;
		const wanted = this.enabled && workspace !== null;
		if (this.sync && (!wanted || this.syncDevice !== workspace?.scope.deviceId)) {
			this.sync.dispose();
			this.sync = null;
			this.syncDevice = null;
		}
		if (wanted && workspace && !this.sync) {
			this.sync = new SyncController(workspace.scope, this.host.vault, workspace.memberName, this.host.syncEvents);
			this.syncDevice = workspace.scope.deviceId;
			this.sync.onChange(() => this.notify());
		}
	}

	private syncDevice: string | null = null;

	public async syncTick(): Promise<void> {
		if (this.sync) await this.sync.tick();
	}

	public markDirty(path: string): void {
		this.sync?.markDirty(path);
	}

	public async confirmDeletes(): Promise<void> {
		if (!this.sync) throw new Error("De sync draait niet.");
		await this.sync.confirmDeletes();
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
		this.sync?.dispose();
		this.sync = null;
		await disconnect();
		this.listeners.clear();
	}
}
