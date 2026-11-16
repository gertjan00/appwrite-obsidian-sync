// De beslisregel per pad: wat moet er gebeuren, gegeven de lokale stand, de stand in de database en de basis
// (wat dit apparaat en de database bij de laatste sync allebei hadden). Puur: geen I/O.
//
// Veiligheid (zie CLAUDE.md, "Nooit per ongeluk bestanden uit de vault verwijderen"):
//   - Lokaal verwijderen ("delete-local") alleen als er een basis is, het lokale bestand sinds die basis niet
//     veranderd is en een ander apparaat in de database expliciet een tombstone zette.
//   - Zonder basis wordt er nooit iets verwijderd, lokaal noch in de database.
//   - Een rij die er bij de basis wel was en nu ontbreekt is een "anomaly": de ronde stopt.
//   - Bij twijfel wint bewaren: een bewerking wint van een verwijdering, aan beide kanten.

export interface RemoteState {
	// null = tombstone (verwijderd)
	checksum: string | null;
	version: bigint;
}

export interface BaseState {
	// null = toen aan beide kanten verwijderd
	checksum: string | null;
	version: bigint;
}

export type Action =
	| { kind: "none" }
	// beide kanten zijn gelijk: alleen de basis bijwerken
	| { kind: "record" }
	| { kind: "upload" }
	| { kind: "download" }
	| { kind: "delete-remote" }
	| { kind: "delete-local" }
	// beide kanten anders veranderd: lokale versie bewaren als kopie, die van de database op het pad
	| { kind: "conflict" }
	// de database mist een rij die er was: stoppen, niets aanraken
	| { kind: "anomaly" };

// local: checksum van het lokale bestand, of null als het er niet is.
export function decide(local: string | null, remote: RemoteState | null, base: BaseState | null): Action {
	const remoteChecksum = remote ? remote.checksum : null;

	if (!base) {
		if (local !== null) {
			if (remoteChecksum === null) return { kind: "upload" };
			return local === remoteChecksum ? { kind: "record" } : { kind: "conflict" };
		}
		return remoteChecksum !== null ? { kind: "download" } : { kind: "none" };
	}

	if (!remote) return { kind: "anomaly" };

	const localChanged = local !== base.checksum;
	const remoteChanged = remoteChecksum !== base.checksum;

	if (!localChanged && !remoteChanged) return remote.version === base.version ? { kind: "none" } : { kind: "record" };

	if (localChanged && !remoteChanged) return local !== null ? { kind: "upload" } : { kind: "delete-remote" };

	if (!localChanged && remoteChanged) {
		if (remoteChecksum !== null) return { kind: "download" };
		// remote verwijderd, lokaal onveranderd sinds de basis
		return local !== null ? { kind: "delete-local" } : { kind: "record" };
	}

	// beide veranderd
	if (local === remoteChecksum) return { kind: "record" };
	if (local !== null && remoteChecksum === null) return { kind: "upload" };
	if (local === null && remoteChecksum !== null) return { kind: "download" };
	return { kind: "conflict" };
}
