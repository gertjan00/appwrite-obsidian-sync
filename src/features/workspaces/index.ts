// ============================================================================
// Module: workspaces (werkruimtes, leden en apparaten) — PUBLIEKE API
// ============================================================================
// Wat is dit? Een werkruimte is één gedeelde vault in de database. Deze module maakt werkruimtes, laat een
// apparaat meedoen als lid, en geeft de WorkspaceScope uit waarmee elke andere module de database bevraagt.
//
// Regel: de rest van de plugin importeert ALLEEN uit "@/features/workspaces".
// Alles in domain/, data/, use-cases/ en ui/ is intern.
//
// Hoe het in elkaar zit
//   createWorkspace / joinWorkspace -> in één transactie: (werkruimte,) lid op naam (bestaat de naam al, dan is
//                                      het dezelfde persoon op een nieuw apparaat) en apparaat. Geeft de
//                                      LocalIdentity terug.
//   load/saveLocalIdentity          -> bewaart die identiteit per apparaat (Obsidian local storage, niet data.json,
//                                      want .obsidian wordt via SharePoint gedeeld).
//   openWorkspace(identity)         -> controleert in één query dat apparaat, lid en werkruimte bij elkaar horen
//                                      en geeft dan de WorkspaceScope uit. Alleen deze functie maakt een scope.
//   listWorkspaces / listMembers    -> voor de keuzelijst en (later) presence.
//   renderWorkspaceSection          -> kiezen, maken of wisselen in de settings-tab.
//
// Data: tabellen workspaces, members, devices (schema in src/db/schema/workspaces.ts). Alle queries in data/.
// Alleen hier nemen data-functies een WorkspaceId in plaats van een scope, omdat ze de scope pas opbouwen.
// ============================================================================

// ---- types ----------------------------------------------------------------
export type { DeviceId, LocalIdentity, MemberId, WorkspaceId, WorkspaceScope } from "./domain/identity";
export type { Member } from "./data/member-store";
export type { WorkspaceSummary } from "./data/workspace-store";
export type { OpenWorkspace } from "./use-cases/open-workspace";
export type { WorkspaceSectionProps } from "./ui/workspace-section";

// ---- lezen ------------------------------------------------------------------
export { listWorkspaces } from "./data/workspace-store";
export { listMembers } from "./data/member-store";
export { openWorkspace } from "./use-cases/open-workspace";
export { loadLocalIdentity } from "./ui/local-identity";

// ---- schrijven --------------------------------------------------------------
export { createWorkspace, joinWorkspace } from "./use-cases/enter-workspace";
export { saveLocalIdentity } from "./ui/local-identity";

// ---- UI ---------------------------------------------------------------------
export { renderWorkspaceSection } from "./ui/workspace-section";
