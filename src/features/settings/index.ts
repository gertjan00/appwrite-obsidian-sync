// ============================================================================
// Module: settings (instellingen en de settings-tab) — PUBLIEKE API
// ============================================================================
// Wat is dit? Wat de plugin in data.json bewaart en de settings-tab die de secties van de andere modules
// samenvoegt.
//
// Regel: de rest van de plugin importeert ALLEEN uit "@/features/settings".
// Alles in domain/ en ui/ is intern.
//
// Hoe het in elkaar zit
//   parseSettings(loadData())  -> zod met standaardwaarden; oude sleutels vallen weg, een kapotte waarde gooit.
//   SettingsTab                -> Database (connection) en, als er verbinding is, Werkruimte (workspaces).
//                                 Luistert naar de sessie zolang hij open is.
//
// Let op: data.json staat in .obsidian en wordt via SharePoint met collega's gedeeld. Alles wat per apparaat
// is (wachtwoord, lid, apparaat) staat daarom niet hier maar in secretStorage of local storage.
//
// Data: geen tabellen.
// ============================================================================

// ---- types ----------------------------------------------------------------
export type { PluginSettings } from "./domain/settings";
export type { SettingsTabHost } from "./ui/settings-tab";

// ---- lezen ------------------------------------------------------------------
export { isConnectionFilledIn, parseSettings } from "./domain/settings";

// ---- UI ---------------------------------------------------------------------
export { SettingsTab } from "./ui/settings-tab";
