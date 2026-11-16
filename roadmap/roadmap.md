# Roadmap

Alleen openstaand werk. Structuur en regels staan in ../CLAUDE.md. Vink `[x]` af en haal een fase weg zodra hij klaar is.

## Fase 1 — Fundament: afmaken
Gebouwd: Appwrite eruit, Drizzle/mssql/zod/vitest erin, `src/db` met eigen migrator, modules `connection`, `workspaces`, `session`, `settings`, dev-build naar de vault met zelf herladen. Open:
- [ ] Wachtwoord van `obsidian` in `.env.local`, daarna `npm run test:int` groen krijgen (nog nooit tegen een echte server gedraaid). `Obsidian_test` is niet meer nodig en mag weg.
- [ ] In Obsidian doorklikken: verbinden, werkruimte maken, meedoen vanaf een tweede apparaat, statusbalk. Vooral: verbindt tedious echt vanuit Obsidian (bundel laadt buiten Obsidian wel).
- [ ] Bundel is 2,2 MB (tedious, @azure/*, iconv-lite, zod). Later kijken of `zod/mini` en het weglaten van de Azure-login schelen.

## Fase 2 — Sync
- [ ] `VaultPort` met een adapter om `app.vault` en een in-memory versie voor de tests (twee apparaten).
- [ ] Vangnet tegen per ongeluk verwijderen (zie CLAUDE.md): alleen op tombstone, via `vault.trash`, stoppen bij een lege of andere database, vragen bij veel verwijderingen. Met een integratietest per geval, vóórdat de sync voor het eerst in de echte vault draait.
- [ ] Eigen testdatabase zodra het team de plugin gebruikt (nu draaien de tests op `Obsidian`).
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
