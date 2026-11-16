# Roadmap

Alleen openstaand werk. Structuur en regels staan in ../CLAUDE.md. Vink `[x]` af en haal een fase weg zodra hij klaar is.

## Fase 1 — Fundament (blokkeert de rest)
- [ ] Appwrite eruit: `appwrite`, `node-appwrite`, `clipboardy`, `appwrite.config.json`, `scripts/fix-appwrite-generation.mjs` en het script `appwrite:generate` weg. De oude code in `src/appwrite/`, `src/types/`, `src/ui/` en `src/settings.ts` verdwijnt per module zodra de vervanger er is.
- [ ] Drizzle (`drizzle-orm`, `drizzle-kit`, versies en overrides uit go-agreed), `mssql`, `zod` en `vitest` erbij. Controleren dat esbuild `mssql`/tedious goed bundelt en dat het in Obsidian desktop verbindt. `isDesktopOnly: true`.
- [ ] `src/db/` (verbinding op basis van de instellingen, `schema/`, `custom-types.ts` uit zalmhuys-chat), `src/lib/result.ts`, `drizzle.config.ts` op `.env.local`, `.env.example`.
- [ ] Testopzet: vitest-projecten `unit` en `integration`, `tests/integration/global-setup.ts` die `<DB_NAME>_test` klaarzet (schema alleen bij gewijzigde hash, zoals go-agreed), een in-memory `VaultPort` en scripts `test`, `test:int`, `test:all`.
- [ ] Module `connection`: verbinding invullen (server, database, gebruiker, wachtwoord in `secretStorage`), testen, schema aanmaken of bijwerken.
- [ ] Module `workspaces`: werkruimte maken of kiezen, lid en apparaat registreren, `WorkspaceScope`.
- [ ] Module `settings`: nieuwe settings-tab die de secties van de modules toont; de oude tab weg.
- [ ] `main.ts` terug naar alleen levenscyclus; de klasse heet niet meer `MyPlugin`.

## Fase 2 — Sync
- [ ] Eerste sync: lege werkruimte vullen vanuit de vault, of een lege vault vullen vanuit de werkruimte (met voortgang in een modal).
- [ ] Heen: vault-events gedebounced naar de database (tekst en binair, checksum, tombstone bij verwijderen, hernoemen als hernoemen).
- [ ] Terug: poll-ronde op `rowversion`, wijzigingen van anderen in de vault zetten zonder dat ze terug-echoën.
- [ ] Conflicten: beide versies bewaren, melding met kiezen. Integratietest met twee apparaten voor elk scenario (tegelijk bewerken, verwijderen tegen bewerken, hernoemen tegen bewerken, offline).
- [ ] Status in de statusbalk (gesynct, bezig, offline, fout) en een command "Nu synchroniseren".
- [ ] Uitsluiten: `.obsidian/` standaard niet (of alleen een keuze uit de instellingen), en een eigen lijst met patronen.
- [ ] Overstappen op migraties zodra de eerste echte werkruimte in gebruik is.

## Fase 3 — Samen
- [ ] `presence`: wie heeft welke notitie open (naam en kleur in de tab of de bestandslijst), oude rijen opruimen.
- [ ] `history`: herstelpunten per notitie (automatisch na een rustmoment en vóór het overschrijven door een sync), lijst en terugzetten.
- [ ] `links`: wikilinks en backlinks in de database, in dezelfde transactie als het bestand.

## Fase 4 — Zoeken
- [ ] `knowledge`: stukken en embeddings (`lib/chunking.ts` en het indexeerpatroon uit zalmhuys-chat), opt-in met keuze van de AI-dienst, statuskleur per notitie, zoeken op betekenis vanuit de command palette.

## Open vragen
- [ ] Nieuwe naam en plugin-id nu Appwrite weg is (`appwrite-obsidian-sync` kan nog, er is geen release). Na de eerste release ligt de id vast.
- [ ] Moet `.obsidian/` (instellingen, thema's, plugins) ook mee, of juist nooit?
- [ ] README herschrijven (nu nog de tekst van de sample plugin).
