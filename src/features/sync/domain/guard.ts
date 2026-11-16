import type { Action } from "./decide";

// Het vangnet over een hele ronde. Een enkele beslissing kan kloppen terwijl het geheel niet klopt: een geleegde
// database, een half gesyncte vault of een collega die per ongeluk een map weggooit. Daarom:
//   - één "anomaly" (rij verdwenen) en de hele ronde stopt: niets uploaden, niets downloaden, niets verwijderen;
//   - meer dan MAX_UNCONFIRMED_DELETES verwijderingen (lokaal of remote) wachten op bevestiging; de rest van de
//     ronde gaat gewoon door.

export const MAX_UNCONFIRMED_DELETES = 10;

export interface PlannedAction {
	path: string;
	action: Action;
}

export type GuardResult<T extends PlannedAction = PlannedAction> =
	| { kind: "stop"; reason: string; paths: string[] }
	| {
			kind: "run";
			actions: T[];
			// wat is tegengehouden tot de gebruiker bevestigt
			held: T[];
	  };

const isDelete = (planned: PlannedAction): boolean =>
	planned.action.kind === "delete-local" || planned.action.kind === "delete-remote";

export function guard<T extends PlannedAction>(plan: readonly T[], deletesConfirmed: boolean): GuardResult<T> {
	const anomalies = plan.filter((planned) => planned.action.kind === "anomaly").map((planned) => planned.path);
	if (anomalies.length > 0) {
		return {
			kind: "stop",
			reason: `${anomalies.length} bestand(en) ontbreken in de database terwijl ze er waren. Sync gestopt, er is niets aangeraakt.`,
			paths: anomalies,
		};
	}

	const deletes = plan.filter(isDelete);
	const hold = !deletesConfirmed && deletes.length > MAX_UNCONFIRMED_DELETES;
	return {
		kind: "run",
		actions: plan.filter((planned) => planned.action.kind !== "none" && !(hold && isDelete(planned))),
		held: hold ? deletes : [],
	};
}
