import type { WorkspaceScope } from "@/features/workspaces";
import type { StoredBase } from "../data/base-store";
import { listAllRemote, listRemoteByPaths, listRemoteChanged, RemoteFile } from "../data/file-store";
import { Action, decide } from "../domain/decide";
import type { PlannedAction } from "../domain/guard";
import { pathKey, VaultPort } from "../domain/vault-port";
import type { LocalIndex } from "./local-index";

export interface Planned extends PlannedAction {
	// checksum van het lokale bestand bij het plannen, null = er is geen lokaal bestand
	local: string | null;
	remote: RemoteFile | null;
	base: StoredBase | null;
}

export interface PlanInput {
	scope: WorkspaceScope;
	vault: VaultPort;
	index: LocalIndex;
	// volledig: alle lokale bestanden, alle rijen en alle basissen; anders alleen `dirty` en wat er sinds `cursor` veranderde
	full: boolean;
	dirty: readonly string[];
	cursor: bigint | null;
	before: bigint;
	// de basis van dit apparaat (bij een volledige ronde vers uit de database, anders uit het geheugen van de engine)
	bases: readonly StoredBase[];
}

export async function planRound(input: PlanInput): Promise<Planned[]> {
	const { scope, vault, index } = input;
	const { bases } = input;
	const baseByFileId = new Map(bases.map((base) => [base.fileId, base]));

	const plan: Planned[] = [];
	for (const base of input.full ? bases : []) {
		if (base.path === null) {
			plan.push({ path: `(bestand ${base.fileId})`, action: { kind: "anomaly" }, local: null, remote: null, base });
		}
	}

	const remoteByKey = new Map<string, RemoteFile>();
	const addRemote = (rows: readonly RemoteFile[]): void => {
		for (const row of rows) remoteByKey.set(pathKey(row.path), row);
	};

	// pad (zoals het lokaal of in de database heet) per sleutel
	const paths = new Map<string, string>();
	const localChecksums = new Map<string, string>();

	if (input.full) {
		addRemote(await listAllRemote(scope));
		for (const entry of await vault.list()) {
			paths.set(pathKey(entry.path), entry.path);
			localChecksums.set(pathKey(entry.path), await index.checksumOfEntry(entry));
		}
	} else {
		addRemote(await listRemoteChanged(scope, input.cursor, input.before));
		const unknown = input.dirty.filter((path) => !remoteByKey.has(pathKey(path)));
		addRemote(await listRemoteByPaths(scope, unknown));
		for (const path of input.dirty) paths.set(pathKey(path), path);
	}

	for (const [key, row] of remoteByKey) if (!paths.has(key)) paths.set(key, row.path);
	if (input.full) {
		for (const base of bases) if (base.path !== null && !paths.has(pathKey(base.path))) paths.set(pathKey(base.path), base.path);
	} else {
		// Kritiek: voor ELK pad in de ronde het lokale bestand echt bekijken, ook voor paden die alleen in de database
		// veranderden. "Niet bekeken" mag nooit als "lokaal verwijderd" tellen.
		for (const [key, path] of paths) {
			const checksum = await index.checksumOf(path);
			if (checksum !== null) localChecksums.set(key, checksum);
		}
	}

	for (const [key, path] of paths) {
		const local = localChecksums.get(key) ?? null;
		const remote = remoteByKey.get(key) ?? null;
		const base = remote ? (baseByFileId.get(remote.id) ?? null) : null;
		const action: Action = decide(local, remote, base);
		plan.push({ path, action, local, remote, base });
	}
	return plan;
}
