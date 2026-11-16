# Vault Sync — visie

## 1. Het probleem en de oplossing

Een team wil één Obsidian-vault delen. De vault staat nu via SharePoint op ieders pc, maar SharePoint synct traag, kent geen samenvoegen en maakt bij gelijktijdig werken conflictkopieën of verliest wijzigingen. Je ziet ook niet wie waar mee bezig is.

De plugin zet elke wijziging binnen een paar seconden in een gedeelde SQL Server-database en haalt wijzigingen van collega's direct op. Iedereen heeft dezelfde vault, ziet wie welke notitie open heeft, en kan op betekenis zoeken door de hele vault. SQL Server is er al, wordt al geback-upt en is makkelijk te bevragen voor andere toepassingen (bijvoorbeeld de kennisbank van zalmhuys-chat).

## 2. Uitgangspunten

### 2.1 Kern

- **Je merkt er niets van tot het nodig is.** Eén keer instellen, daarna gewoon werken in Obsidian. De plugin vraagt alleen aandacht bij een conflict of een fout.
- **Er gaat nooit iets verloren.** Bij twijfel (beide kanten gewijzigd) bewaart de plugin beide versies en laat de gebruiker kiezen. Herstelpunten per notitie voor het dagelijkse "even terug", de SQL Server-backups (full backup chain) en SharePoint als vangnet voor de rest.
- **De database is de bron van waarheid voor het team; de vault is de werkplek.** Werken zonder verbinding kan altijd; bij terugkomen synct de plugin wat er tussendoor veranderde.
- **Rechtstreeks naar SQL Server.** Geen eigen server ertussen. Wie de vault heeft, mag alles; dat is nu met SharePoint ook zo. Daardoor desktop-only.
- **Bekende patronen.** Wat Obsidian al heeft (bestanden, wikilinks, de statusbalk, de command palette) gebruiken we; we bouwen alleen bij wat het team samen nodig heeft.

### 2.2 Begrippen

- **Werkruimte:** één gedeelde vault in de database. Een database kan er meerdere hebben.
- **Lid:** een persoon in de werkruimte (naam en kleur, voor wie-zit-waar en "laatst gewijzigd door").
- **Apparaat:** één installatie van de plugin bij een lid; onthoudt per bestand de stand van de laatste sync.
- **Sync:** heen (lokale wijziging naar de database) en terug (wijziging van een ander naar de vault).
- **Conflict:** een bestand dat zowel lokaal als in de database veranderd is sinds de laatste sync.
- **Herstelpunt:** een bewaarde stand van een notitie waar je naar terug kunt.
- **Zoekindex:** de notities in stukken met embeddings, voor zoeken op betekenis.

### 2.3 Toetsvragen

Bij elk scherm of elke functie kort nagaan:
- Kan iemand die de plugin niet kent het instellen zonder uitleg?
- Gaat er in elk scenario (offline, tegelijk bewerken, hernoemen terwijl een ander schrijft) niets verloren?
- Is een fout zichtbaar zonder de console te openen?
- Werkt het nog met een vault van tienduizend bestanden en een team van twintig man?

## 3. Wat het later kan worden

- Live samen in één notitie typen (Yjs, zoals `collab` in zalmhuys-chat), in plaats van bestand-voor-bestand.
- De vault als kennisbank voor zalmhuys-chat of een andere AI, omdat de index al in SQL Server staat.
- Mobiel, via een dunne API tussen plugin en database.
