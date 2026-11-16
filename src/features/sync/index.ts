// ============================================================================
// Module: sync (bestanden tussen vault en database) — PUBLIEKE API
// ============================================================================
// Wat is dit? Houdt de bestanden van de vault en de werkruimte in de database gelijk, op dit apparaat. Wijzigingen
// gaan heen, wijzigingen van anderen komen terug, en bij twijfel wint bewaren.
//
// Regel: de rest van de plugin importeert ALLEEN uit "@/features/sync".
// Alles in domain/, data/, use-cases/ en ui/ is intern.
//
// Hoe het in elkaar zit
//   SyncEngine.runRound()   -> één ronde: plannen (plan-round.ts), vangnet (domain/guard.ts), uitvoeren
//                              (execute-round.ts, in pakketten). De eerste ronde is volledig, daarna alleen markDirty-paden en
//                              wat er sinds de cursor (devices.pull_cursor, rowversion) in de database veranderde.
//   domain/decide.ts        -> de beslisregel per pad: lokale checksum, rij in de database, basis van dit apparaat.
//                              LEES DIT EERST. Zonder basis wordt er nooit iets verwijderd; lokaal verwijderen
//                              alleen op een tombstone van een ander apparaat; een verdwenen rij stopt de ronde.
//   domain/guard.ts         -> meer dan MAX_UNCONFIRMED_DELETES verwijderingen wachten op confirmDeletes().
//   Conflict                -> de lokale versie krijgt "<naam> (conflict <lid> <tijd>).<ext>", de versie uit de
//                              database komt op het pad; de kopie gaat de volgende ronde als nieuw bestand mee.
//   SyncController          -> draait de rondes (tick), houdt de status bij en meldt conflicten en fouten.
//   Aan/uit                 -> per apparaat (load/saveSyncEnabled, local storage), standaard uit.
//   VaultPort               -> wat de sync van een vault nodig heeft; createObsidianVault() voor app.vault.
//
// Data: tabellen files (één rij per pad, tombstone bij verwijderen, rowversion) en device_files (de basis per
// apparaat). Schema in src/db/schema/files.ts. Alle queries in data/.
// ============================================================================

// ---- types ----------------------------------------------------------------
export type { VaultEntry, VaultPort } from "./domain/vault-port";
export type { RoundReport } from "./use-cases/sync-engine";
export type { ExecuteContext } from "./use-cases/execute-round";

// ---- sync -------------------------------------------------------------------
export { SyncEngine } from "./use-cases/sync-engine";
export { LocalIndex } from "./use-cases/local-index";
export { MAX_FILE_BYTES } from "./use-cases/execute-round";
export { MAX_UNCONFIRMED_DELETES } from "./domain/guard";
export { SyncController } from "./use-cases/sync-controller";
export type { SyncEvents, SyncStatus } from "./use-cases/sync-controller";

// ---- Obsidian ---------------------------------------------------------------
export { createObsidianVault } from "./ui/obsidian-vault";
export { loadSyncEnabled, saveSyncEnabled } from "./ui/sync-enabled";
export { renderSyncSection, syncStatusText } from "./ui/sync-section";
export type { SyncSectionProps } from "./ui/sync-section";
