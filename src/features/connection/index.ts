// ============================================================================
// Module: connection (verbinding met SQL Server) — PUBLIEKE API
// ============================================================================
// Wat is dit? Hoe de plugin SQL Server bereikt: de instellingen (server, poort, database, gebruiker, naam van
// het wachtwoord in secretStorage), het verbinden zelf en het bijwerken van het schema.
//
// Regel: de rest van de plugin importeert ALLEEN uit "@/features/connection".
// Alles in domain/, data/, use-cases/ en ui/ is intern.
//
// Hoe het in elkaar zit
//   connect(settings, password) -> valideert (zod), opent de verbinding in src/db en past ontbrekende migraties
//                                  toe (src/db/migrate.ts). Bekende verbindingsfouten (inloggen, niet bereikbaar,
//                                  time-out, instantie onbekend) komen terug als Result; de rest gooit.
//   disconnect()                -> sluit de verbinding (bij unload of opnieuw verbinden).
//   renderConnectionSection()   -> de velden en de knop Verbinden in de settings-tab.
//
// Data: geen eigen tabellen; de verbinding zelf staat in src/db/index.ts.
// ============================================================================

// ---- types ----------------------------------------------------------------
export type { ConnectionSettings } from "./domain/connection-settings";
export type { Connected } from "./use-cases/connect";
export type { ConnectionSectionProps } from "./ui/connection-section";

// ---- instellingen -----------------------------------------------------------
export { connectionSettingsSchema, EMPTY_CONNECTION_SETTINGS } from "./domain/connection-settings";

// ---- verbinden --------------------------------------------------------------
export { connect, disconnect } from "./use-cases/connect";

// ---- UI ---------------------------------------------------------------------
export { renderConnectionSection } from "./ui/connection-section";
