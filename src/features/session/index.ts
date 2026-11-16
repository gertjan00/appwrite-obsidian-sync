// ============================================================================
// Module: session (de toestand van de plugin op dit apparaat) — PUBLIEKE API
// ============================================================================
// Wat is dit? Eén Session per geladen plugin: verbonden of niet, welke werkruimtes er zijn en in welke dit
// apparaat zit. Orkestreert connection en workspaces; de settings-tab en de statusbalk lezen hem.
//
// Regel: de rest van de plugin importeert ALLEEN uit "@/features/session".
// Alles in use-cases/ en ui/ is intern.
//
// Hoe het in elkaar zit
//   connect()          -> connection.connect met het wachtwoord uit secretStorage, dan de werkruimtes ophalen
//                         en de bewaarde identiteit openen (workspaces.openWorkspace). Fouten worden state.
//   create()/join()    -> werkruimte maken of meedoen, identiteit bewaren, opnieuw openen.
//   leave()            -> identiteit vergeten op dit apparaat (de rijen in de database blijven).
//   onChange()         -> luisteraars (settings-tab, statusbalk).
//   renderStatusBar()  -> "Vault sync: <werkruimte>" of de fout.
//
// Data: geen eigen tabellen. Later hangt de sync (fase 2) aan de scope van de open werkruimte.
// ============================================================================

// ---- types ----------------------------------------------------------------
export type { SessionHost, SessionState } from "./use-cases/session";

// ---- sessie -----------------------------------------------------------------
export { Session } from "./use-cases/session";

// ---- UI ---------------------------------------------------------------------
export { renderStatusBar, statusText } from "./ui/status-bar";
