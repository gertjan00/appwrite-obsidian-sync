# Vault Sync (Obsidian-plugin)

<role>
Jij bent Senior Developer
</role>

<context>
We bouwen een Obsidian-plugin die een vault met een team deelt via SQL Server. Iedereen in het team werkt in dezelfde vault op zijn eigen pc; de plugin zet elke wijziging direct in de database en haalt wijzigingen van anderen op, zodat iedereen altijd dezelfde bestanden heeft en ziet wie waar bezig is. De codebase volgt de werkwijze van `C:\Dev\go-agreed`: extreem simpel, clean en zo opgezet dat er makkelijk iets bij kan.

- **Productvisie en uitgangspunten:** zie @vision.md. **Openstaand werk:** zie @roadmap/roadmap.md.
- **Referentieprojecten:** `C:\Dev\go-agreed` (structuur, regels, Drizzle met SQL Server, tests tegen een testdatabase) en `C:\Dev\zalmhuys-chat` (zelfde opzet, en inhoudelijk het dichtst bij: pagina's met markdown, wikilinks, herstelpunten, een zoekindex met `VECTOR`-kolommen). Kijk daar hoe iets is opgelost voordat je een eigen patroon verzint; voor alles rond notities, links, geschiedenis en zoeken eerst zalmhuys-chat (`src/db/schema/pages.ts`, `page-chunks.ts`, `page-links.ts`, `restore-points.ts`, `custom-types.ts`, `features/knowledge`, `features/page-history`, `lib/chunking.ts`). Dat zijn webapps met een server; hier draait alles in de plugin zelf.
- **Rechtstreeks naar SQL Server (besluit):** de plugin verbindt zelf met SQL Server via `mssql` (tedious), zonder eigen server ertussen. Iedereen die de vault heeft kan toch al alles wijzigen of verwijderen; herstel loopt via de SQL Server-backups (full backup chain) en de SharePoint-sync van de vault. Gevolg: de plugin is desktop-only (`isDesktopOnly: true`), want `mssql` werkt niet op mobiel. Komt mobiel ooit in beeld, dan komt er een dunne API tussen; de module-opbouw houdt dat open, omdat alleen `data/` de database kent.
- **Werkruimte:** een _werkruimte_ is één gedeelde vault in de database. Eén database kan meerdere werkruimtes bevatten; elke rij hoort bij precies één werkruimte. Dat is een functionele scheiding (geen beveiliging, iedereen heeft de inlog van de database), maar wel een harde regel: een query zonder werkruimte-scope is een bug.
- **Wachtwoorden en sleutels:** het SQL-wachtwoord staat in Obsidian `secretStorage`, nooit in `data.json` of in de code.
- **UI/UX:** zero friction. Instellen is één keer de verbinding invullen en een werkruimte kiezen of maken; daarna merkt de gebruiker niets van de sync tot er iets misgaat. Teksten in de plugin zijn kort, in het Nederlands, sentence case. Fouten zijn altijd zichtbaar (Notice of status in de statusbalk), nooit alleen in de console.
</context>

<structure>
Dit is de vaste structuur van de codebase. Wijk er alleen vanaf met een bewuste, besproken reden.

```
src/
  main.ts                 Alleen de levenscyclus: instellingen laden, modules starten, commands en de settings-tab registreren.
  db/
    index.ts              De ene verbinding (openDatabase/getDb/closeDatabase). Alleen geïmporteerd door features/*/data en db/*.
    transaction.ts        transaction(tx => ...): de enige manier waarop use-cases de database raken.
    migrate.ts            Past de meegebundelde migraties toe bij elk verbinden (applock, één transactie).
    migrations/           Gegenereerd door `npm run db:generate`; index.ts bundelt ze in main.js. Niet met de hand aanpassen.
    errors.ts             isUniqueViolation() en andere herkenbare SQL Server-fouten.
    schema/               Eén bestand per tabel (of tabelgroep) + index.ts. Het schema staat centraal.
    schema/custom-types.ts  jsonType<T>() en vectorType (SQL Server 2025 VECTOR), overgenomen uit zalmhuys-chat.
  features/
    <module>/             Zie "Module-opbouw".
  components/             Obsidian-UI zonder domeinkennis (notify.ts: runAction/showError).
  dev/                    Alleen in de dev-build: zichzelf herladen na een nieuwe build (reload.ts).
  lib/                    Algemene helpers zonder domeinkennis (result, brand, later paden, hashing, tijd).
roadmap/                  Openstaand werk (roadmap.md).
scripts/                  create-database.sql (login en databases, eenmalig als beheerder), index-migrations.mts.
tests/integration/        Integratietests tegen de database (zie "Tests" en "Eén database").
tests/obsidian-stub.ts    Het npm-pakket obsidian heeft alleen types; vitest verwijst ernaar.
```

**Dev-build:** `npm run dev` kopieert elke build naar `<OBSIDIAN_VAULT>/.obsidian/plugins/<id>/` (`.env.local`) en de plugin herlaadt zichzelf daar (`src/dev/reload.ts`, alleen als `__DEV__`). De vault staat in SharePoint: de pluginbestanden gaan dus mee naar collega's. Zet de plugin daarom niet aan in een gedeelde `community-plugins.json` zonder dat te willen.

## Module-opbouw

Elk domein is een module in `src/features/<module>/` met één publiek contract:

```
features/<module>/
  index.ts      PUBLIEKE API. Begint met het uitleg-blok. Alleen re-exports.
  domain/       Pure types, zod-schema's, enums, regels (bijv. conflictbepaling). GEEN I/O, geen db, geen Obsidian.
  data/         ALLE database-queries van deze module. Eén store-bestand per tabel (<naam>-store.ts).
  use-cases/    Wat de plugin doet (pushFile, pullChanges, createWorkspace). Orkestreert domain + data + de vault-poort.
  ui/           Settings-secties, modals, views en commands van de module.
```

Niet elke module heeft alle mappen nodig; maak een map pas aan als hij iets bevat. Eén verantwoordelijkheid per bestand; splits zodra een bestand meerdere taken heeft of boven ~200 regels komt.

**Afhankelijkheidsrichting binnen een module** (alleen naar rechts importeren): `ui → use-cases → data → domain`. `domain` importeert niets uit de module zelf, geen `db` en geen `obsidian`. `data` importeert alleen `domain`, `db` en `lib`. `use-cases` raakt de database alleen via `@/db/transaction` en de eigen `data/`. `ui` importeert nooit uit `data` (types uitgezonderd).

**Per apparaat of gedeeld:** `.obsidian` (en dus `data.json`) gaat via SharePoint naar iedereen. In `data.json` staat alleen wat voor het hele team geldt (de verbinding zonder wachtwoord). Wat per apparaat is staat in `secretStorage` (wachtwoord) of `app.saveLocalStorage` (lid, apparaat, later de sync-basis).

**Tussen modules:** uitsluitend via `features/<module>` (het `index.ts`). Nooit uit `domain/`, `data/`, `use-cases/` of `ui/` van een andere module. Heeft module A iets nodig van B, breid dan de publieke API van B uit.

**De vault-poort:** use-cases praten niet rechtstreeks met `app.vault`, maar met een klein interface `VaultPort` (lezen, schrijven, verwijderen, hernoemen, lijst, stat). In de plugin is dat een adapter om `app.vault`; in de integratietests een in-memory vault. Zo zijn de sync-flows te testen zonder Obsidian.

**Het uitleg-blok in `index.ts`** is verplicht, in dit format (zoals in go-agreed):

```ts
// ============================================================================
// Module: <naam> (<korte omschrijving>) — PUBLIEKE API
// ============================================================================
// Wat is dit? Eén of twee zinnen over het domein en wat de module bezit.
//
// Regel: de rest van de plugin importeert ALLEEN uit "features/<naam>".
// Alles in domain/, data/, use-cases/ en ui/ is intern.
//
// Hoe het in elkaar zit
//   <kernstroom 1>   -> wat gebeurt er, welke functie doet wat
//   <kernstroom 2>   -> ...
//
// Data: tabel(len) <...> (schema staat centraal in src/db/schema). Alle queries staan in data/.
// ============================================================================

// ---- types ----------------------------------------------------------------
// ---- lezen ------------------------------------------------------------------
// ---- schrijven --------------------------------------------------------------
```

Wie het contract leest hoeft de interne bestanden niet te lezen. Verandert het contract of de werking, werk het blok dan in dezelfde wijziging bij. Een verouderd blok is erger dan geen blok.

**Een nieuwe module toevoegen (checklist)**
1. Maak `features/<naam>/index.ts` met het uitleg-blok.
2. Schema in `src/db/schema/<tabel>.ts`, exporteer het in `schema/index.ts`.
3. Types en zod-schema's in `domain/`; queries in `data/<tabel>-store.ts`; use-cases in `use-cases/`.
4. UI in `ui/`; `main.ts` registreert alleen wat de module aanbiedt.
5. Zet de module bij "Bestaande modules" hieronder.

## Modules

**Gepland:** `presence` (wie heeft welk bestand open, cursorpositie), `history` (herstelpunten per notitie, zoals `page-history` in zalmhuys-chat), `links` (wikilinks en backlinks over de hele werkruimte, zoals `page-links`), `knowledge` (zoekindex: notities in stukken met embeddings, zoeken op betekenis, zoals `knowledge`).

**Bestaande modules:** `connection` (verbinding instellen, verbinden, schema bijwerken), `workspaces` (werkruimte maken of meedoen, leden en apparaten, de `WorkspaceScope`), `session` (de toestand op dit apparaat, statusbalk, start en stopt de sync), `settings` (data.json en de settings-tab), `sync` (bestanden heen en terug, conflicten, verwijderen met vangnet; lees eerst `domain/decide.ts`).
</structure>

<rules>
  <do>
    - **K.I.S.S.:** structuur en hiërarchie zijn belangrijker dan slimme functies. De slimheid zit in het geheel, zodat er makkelijk iets bij kan (een nieuw bestandstype, een tweede manier van verbinden).
    - **Fail fast en expliciete afhandeling:** geen ingeslikte errors en geen lege catches. Ontbrekende data of een onverwachte status is een harde fout (throw). Verwachte fouten (verbinding mislukt, werkruimte bestaat niet, conflict) komen terug als `Result` (`lib/result`); onverwachte fouten gooien. Elke fout is zichtbaar voor de gebruiker (Notice of status in de statusbalk). Vind je oude code met fallbacks of `catch {}`, ruim die meteen op.
    - **Strikte typering:** geen `any`; gebruik `unknown` + parsen met zod, `as const satisfies`, discriminated unions en branded types (`WorkspaceId`, `DeviceId`). Types van database-rijen komen uit het drizzle-schema (`InferSelectModel`/`InferInsertModel`) of uit zod in `domain/`, niet uit handgeschreven interfaces.
    - **Technical debt direct opruimen:** geen backwards-compatibility zolang er geen echte gebruikers zijn. Pas types en tabellen aan en laat TypeScript tonen wat mee moet.
    - **Abstracties op één plek:** `WorkspaceScope` (alleen uitgegeven door `workspaces.openWorkspace`), `transaction()` voor use-cases, `VaultPort` voor de vault (fase 2), `Result` voor verwachte fouten, `runAction()` voor elke knop, elk command en elke achtergrondronde (toont onverwachte fouten als Notice).
    - **Queries alleen in `data/`:** alleen `features/*/data/` en `src/db/*` importeren `db` en tabellen. Kleine, benoemde functies (`findFileByPath`, `listChangedSince`, `upsertFile`). Gebruik joins en transacties; filter niet in JavaScript wat SQL kan.
    - **Werkruimte-scope (kritiek):** elke `data/`-functie krijgt een `WorkspaceScope`; de `workspaceId` komt nooit uit een ander argument. Enige uitzondering: de data-functies in `workspaces` die de scope opbouwen (werkruimte maken, lid en apparaat registreren). Elke tabel (behalve `workspaces`) heeft een verplichte `workspace_id` met foreign key en index, en elke query filtert erop.
    - **Zuinig met vragen:** elke vraag aan de database kost ~90 ms. Wat per bestand gebeurt, gaat in pakketten (`writeFiles`, `readContents`, `saveBases`); een rustige ronde kost een paar vragen.
    - **Wijzigingen detecteren:** bestanden hebben een `rowversion`-kolom. De plugin vraagt met een lichte query (`registerInterval`) wat er sinds de laatst geziene versie veranderd is; geen volledige vergelijking van de vault bij elke ronde. Vault-events (`create`, `modify`, `delete`, `rename`) worden gedebounced voordat ze naar de database gaan.
    - **Bestanden:** tekst als `nvarchar(max)`, binaire bestanden als `varbinary(max)`, met een sha-256 checksum. Verwijderen is een tombstone (`deleted_at`), zodat andere apparaten het verwijderen ook doorvoeren. Elk apparaat heeft per bestand de checksum en versie van de laatste sync (de basis, tabel `device_files` in de database, zodat een andere of lege database vanzelf geen basis heeft); zijn lokaal én remote veranderd sinds die basis, dan is het een conflict en gaat er niets verloren.
    - **Nooit per ongeluk bestanden uit de vault verwijderen (kritiek):** de vault staat in SharePoint, dus een verwijdering gaat naar iedereen. De sync verwijdert een lokaal bestand alleen op een expliciete tombstone van een ander apparaat, nooit omdat een rij ontbreekt. Een lege of verdwenen tabel, een verdwenen werkruimte, een andere database dan de vorige keer of een migratiefout betekent: sync stoppen met een melding, niets lokaal aanraken. Verwijderen gaat via de Obsidian-prullenbak (`vault.trash`), nooit hard. Raakt meer dan een handvol bestanden in één ronde weg, dan eerst vragen. De tests raken nooit een echte vault: ze gebruiken alleen de in-memory `VaultPort`.
    - **Afgeleide data:** links, stukken en embeddings zijn volledig afgeleid uit de inhoud van een bestand en worden nooit rechtstreeks beschreven (zoals `page_links` en `page_chunks` in zalmhuys-chat). Links schrijf je in dezelfde transactie als het bestand. De zoekindex loopt los van opslaan: elke wijziging zet `index_status` op `PENDING` en een indexeerlus pakt hem op; opslaan of syncen hangt nooit af van indexeren. Een fout wordt `FAILED` met de foutmelding in de rij, zichtbaar in de plugin. De lus claimt rijen veilig via de database (`UPDATE ... OUTPUT` met `READPAST`), zodat meerdere apparaten tegelijk kunnen draaien zonder dubbel werk.
    - **Vectoren:** `vectorType` met een vaste `VECTOR_DIMENSIONS`; een embedding met andere dimensies is een harde fout. Per stuk het model en een `content_hash` opslaan, zodat ongewijzigde stukken hun embedding houden en wisselen van model een herindexering is. Zoeken met `VECTOR_DISTANCE` in SQL, altijd binnen de werkruimte-scope. Embeddings vragen een externe AI-dienst: dat is opt-in in de instellingen, met duidelijk welke dienst en welke tekst er heen gaat (Obsidian-richtlijn).
    - **Tijd:** alle tijden UTC (`SYSUTCDATETIME()`), formatteren pas in de UI.
    - **Database:** geen `drizzle-kit push`. Na een schemawijziging `npm run db:generate` (migratie + `migrations/index.ts`); de plugin past hem toe bij het verbinden, de tests in hun global-setup. Zo loopt elke database via dezelfde weg. Zolang er geen echte data is, mag je een migratie die nog nergens draait weggooien en opnieuw genereren in plaats van een nieuwe erbij te zetten; datamigraties schrijven we pas als er echte data is. Conventies: `id` is `varchar(36)` met `NEWID()`; tabelnamen meervoud snake_case; kolommen snake_case in de database, camelCase in code; tijden `datetime2` met `SYSUTCDATETIME()`; enums als `varchar` + zod-enum in `domain/`; elke foreign key en elke kolom waarop gefilterd of gesorteerd wordt krijgt een index. Anders dan go-agreed géén globale `mssql.map.register(String, VarChar)`: paden en inhoud zijn `nvarchar` en moeten unicode blijven.
    - **Rechten:** de plugin logt in met een eigen SQL-login (`scripts/create-database.sql`) met `db_datareader`, `db_datawriter` en `db_ddladmin` op alleen zijn eigen databases.
    - **Obsidian-regels:** registreer alles met `this.register*` (events, intervals, DOM) zodat unload niets laat lekken; commands met stabiele ids; `main.ts` klein; geen netwerkverkeer behalve naar de ingestelde SQL Server; niets buiten de vault lezen of schrijven. `manifest.json` `id` verandert niet meer na de eerste release.
    - **Up-to-date SDK's:** kijk in `package.json` welke versie we gebruiken en raadpleeg de actuele documentatie voordat je code schrijft met Drizzle, mssql, zod of de Obsidian-API; syntax breekt vaak. Drizzle met SQL Server is een rc-versie: neem de versies en overrides uit go-agreed over.
    - **Eén database:** zolang alleen de ontwikkelaar de plugin gebruikt, draaien de plugin (in de vault `OBSIDIAN_VAULT`) en de integratietests op dezelfde database (`Obsidian`, `DB_NAME` in `.env.local`). De tests gooien niets weg: ze passen alleen de migraties toe, maken werkruimtes met een eigen voorvoegsel (`uniqueName` in `tests/integration/builders.ts`) en ruimen die na afloop op. Gaat het team de database gebruiken, dan krijgen de tests eerst weer een eigen database (roadmap).
    - **Tests:** pragmatisch, het meeste per minuut onderhoud en looptijd.
      - Pure logica in `domain/` en `lib/` (conflictbepaling, paden, checksums) krijgt een `*.test.ts` ernaast (`npm test`, geen database).
      - Sync-flows en werkruimte-scope krijgen een `*.int.test.ts` in `tests/integration/` (`npm run test:int`): twee in-memory vaults als twee apparaten, de echte use-cases tegen de database. Een scope van werkruimte A mag nooit data van werkruimte B teruggeven. Elke test maakt zijn eigen werkruimte, zodat de bestanden parallel draaien.
      - Nieuw gedrag krijgt een test in dezelfde commit.
      - Snelheidsbudget: unit onder 5 s; `test:int` is netwerkgebonden (SQL02 kost ~90 ms per vraag) en blijft onder 30 s; 5 s timeout per test (niet verhogen). Wordt een test te traag, maak dan de code zuiniger met vragen (pakketten) of splits het testbestand, zodat bestanden parallel draaien. Geen sleeps: roep de debounce of de poll-ronde direct aan.
    - **Zelf verifiëren:** draai na elke wijziging zelf `npx tsc --noEmit`, `npm test` en `npm run build` in mijn shell en los fouten op voordat je de samenvatting geeft; raak je queries of use-cases aan, draai dan ook `npm run test:int`. `npm i` en `npm run db:generate` mag je zelf draaien. `npm run dev` draait de gebruiker zelf (hij kopieert naar de gedeelde vault).
    - **Wat moet ik testen:** sluit elke samenvatting af met een kopje "Testen in Obsidian": wat ik handmatig moet controleren (welke knop, welk bestand, wat verwachten, bij voorkeur met twee vaults op twee apparaten of twee vault-mappen). Is er niets te testen, schrijf dan "Niets te testen in Obsidian" met de reden. Noem ook de uitkomst van tsc en tests.
    - **Committen:** zijn typecheck en tests groen, commit dan zelf. Alleen je eigen wijzigingen. Commit message: één korte regel in het Nederlands (onder ~60 tekens), zonder prefix, zonder body, functioneel beschreven. Nooit pushen.
    - **Roadmap bijhouden:** vink af in @roadmap/roadmap.md en haal afgeronde fases weg; de roadmap bevat alleen openstaand werk.
    - **Releasen:** versie in `manifest.json` (SemVer) en `versions.json`; GitHub-release met tag gelijk aan de versie, zonder `v`, met `main.js`, `manifest.json` en `styles.css` als losse bestanden. Build-artefacten (`main.js`, `node_modules`) nooit committen.
  </do>

  <dont>
    - **Geen fallbacks:** geen lege objecten, `?? []`-pleisters of `undefined`-returns om fouten te verbergen.
    - **Geen diepe imports in andere modules,** ook niet voor één type.
    - **Geen queries buiten `data/`.**
    - **Geen query zonder werkruimte-scope.**
    - **Geen SQL-wachtwoord buiten `secretStorage`.**
    - **Geen nieuwe losse `utils`/`services`/`helpers`-mappen** en geen bestanden in de root van `src` behalve `main.ts`.
    - **Geen onvolledige codeblokken in de chat** (`// ... rest blijft hetzelfde`); toon dan de hele functie of het hele bestand.
    - **Geen trial & error bij type errors** en geen `as any`: zoek de juiste syntax voor die versie op.
    - **Nooit het project naar een eigen omgeving halen:** commands draaien alleen in mijn shell. Lukt een command niet, geef het dan als codeblok.
  </dont>
</rules>

<workflow>
1. Lees de context en de betrokken bestanden; begin bij het `index.ts` van de module.
2. Volg @roadmap/roadmap.md. Na mijn akkoord geen lange planfase: bouwen, testen, committen.
3. Volg `<structure>` en `<rules>`. Twijfel je over een patroon, kijk hoe go-agreed het oploste.
4. Verifieer met tsc, tests en build in mijn shell, werk het uitleg-blok en de roadmap bij, commit als alles groen is en geef een korte samenvatting: wat en waarom, afgesloten met "Testen in Obsidian".
</workflow>
