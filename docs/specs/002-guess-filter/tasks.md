# US-17: Filtriranje neuspešnih ugibanj — naloge

Status: POTRJENO — izvedene in zaključene T01–T22; uporabnica je 9. 12. 2026 potrdila uspešen ročni pregled US-17.
Uporabnica je potrdila `spec.md`, `plan.md` in ta `tasks.md` ter dovolila
izvedbo T01–T21 v tem vrstnem redu; T22 je zaključen po njeni izrecni potrditvi ročnega pregleda. Potrditev izvedbe je bila zabeležena tu
PRED prvo spremembo aplikacijske kode. Označene so samo dejansko zaključene naloge.

Dodatna uporabničina zahteva ob potrditvi: pri T13 pred vrnitvijo na `VSI` počisti iskalno polje.

Viri: [spec.md](spec.md) (Z1–Z7, K1–K5, primer D), [plan.md](plan.md) (datoteke, matrika, MCP scenariji).
Orodje: Claude Code, model `claude-opus-5-5`, projektna skilla `minigame-gameplay` in `minigame-verify`
(oba naložena prek orodja Skill).

Razširitev obsega: vpis US-17 v `docs/05-uporabniske-zgodbe.md` (T16) dovoljuje zadnje izrecno
uporabničino naročilo, ki ima prednost pred predhodno omejitvijo dokumentacijskega obsega. Uporabnica je
obseg izrecno razširila tudi na posodobitev `spec.md` in `plan.md`: oba sta dopolnjena samo s statusom
izvedbe in dejanskim odmikom postavitve zavihkov (T15); potrjene zahteve Z1–Z7 in kriteriji K1–K5 niso
spremenjeni. Posodobitev uvodnega števila zgodb je rutinska uskladitev ob vpisu nove zgodbe.

Izven obsega: `useGame.ts`, `App.tsx`, `GuessLogRow.tsx`, `types/game.ts`, `index.css`, backend, shramba,
podatkovni model, odvisnosti, konfiguracije, hooki in zaščite, CI/CD, produkcija. Brez commita, pusha in PR.

## Priprava

- [x] T01 — Z `git status --short --branch` preveri vejo `feature/guess-filter` in da so necommitane
  samo datoteke v `docs/specs/002-guess-filter/`. Ob tujih spremembah ustavi in sporoči.
  (K1–K5, Z7; procesni pogoj)
- [x] T02 — Preberi `GuessLogSidebar.tsx` in `components/index.ts`; v `scripts/frontend.test.tsx` preglej
  testne konvencije (uvozi, `test.each`, `renderToStaticMarkup`) in morebitne obstoječe teste sidebarja.
  Z Grep poišči vse uporabnike `SortOrder`/`FilterMode`. (K1–K5, Z7; procesni pogoj)
  Rezultat: orodji Grep/Glob v seji nista bili na voljo, shell grep ni dovoljen. Prebrani so bili
  `components/index.ts`, `sidebar/index.ts`, `App.tsx`, `GuessLogRow.tsx`, `types/game.ts`: tipov ne uvaža
  nihče razen ponovnega izvoza prek `index.ts`; obstoječih testov sidebarja ni. Celovitost potrdi `npm run build`.
  Končna bralna potrditev koordinatorja (po izvedbi, z bralnim `rg` v `src` in `scripts`): `SortOrder` in
  `FilterMode` se uporabljata samo v `src/utils/guess-log.ts`, `GuessLogSidebar.tsx` in novih testih;
  obstoječi ponovni izvozi so ohranjeni.

## Implementacija

- [x] T03 — Ustvari `src/utils/guess-log.ts`: tipa `SortOrder` in `FilterMode` (`'all' | 'hits' | 'misses'`)
  ter čista funkcija `getVisibleGuesses(guesses, filterMode, filterText, sortOrder)`. Obstoječa logika
  filtra, iskanja (`trim`, neobčutljivo na velikost črk) in razvrščanj prenesena nespremenjena; dodan le
  pogoj `'misses'` (`hits === 0`). Vrne novo tabelo, vhoda ne spreminja. (K1, K3, K4, Z7)
- [x] T04 — `GuessLogSidebar.tsx`: uporabi funkcijo in tipa; `export type { SortOrder, FilterMode }` ohrani
  obstoječe izvoze. Privzeti filter ostane `'all'`. (K3, K5, Z7)
- [x] T05 — Tretji zavihek `BREZ ZADETKOV {n}`: mreža `1fr 1fr 1fr`, razreda `wf-btn`/`wf-btn-dark`,
  števec iz celotnega `guesses` (`hits === 0`), neodvisen od iskanja in razvrščanja. (K1, K2)
  Odstopanje po T15: mreža `1fr 1fr 1fr` se v brskalniku ni prilegala; zamenjana z lokalnim inline
  `flex` + `flexWrap: 'wrap'` in `flex: '1 1 auto'` na vseh treh gumbih (glej rezultate T15).
- [x] T06 — Ohrani `orderMap` iz celotnega `guesses`, izvirne številke vrstic in obe obstoječi sporočili
  za prazen seznam brez sprememb besedila. (K4, K5)
- [x] T07 — Med urejanjem T03–T06 dejansko preglej izpis samodejnega `PostToolUse` lint hooka
  (`.claude/hooks/lint-file.mjs`) po vsakem Edit/Write; opozorila odpravi v kodi, ne s spremembo pravil,
  hooka ali zaščit. Zabeleži, ali se je hook sprožil in kaj je vrnil. (K1–K5, Z7; procesni pogoj)
  Rezultat (dejanski izpis hooka v seji, ne simulacija): Write `src/utils/guess-log.ts` →
  `Oxlint uspešen: src/utils/guess-log.ts`. Pet zaporednih Edit klicev na `GuessLogSidebar.tsx`: po 1.
  (dodan uvoz) in 2. (ponovni izvoz tipov) je hook vrnil blokirajoče opozorilo `eslint(no-unused-vars):
  Identifier 'getVisibleGuesses' is imported but never used` (vmesno stanje, uvoz še ni bil uporabljen);
  po 3. (uporaba funkcije), 4. in 5. urejanju `Oxlint uspešen`. Pravila, hook in zaščite niso spremenjeni.
  Hook preverja samo JS/TS; za Edit dokumentov `.md` ni vrnil izpisa.

## Avtomatski testi (Vitest: čiste funkcije in SSR, brez klikov)

- [x] T08 — V `scripts/frontend.test.tsx` dodaj `describe('US-17: …')` s podatki D (vhod obrnjen,
  najnovejši prvi). Matrika `test.each` 3 filtri × 3 razvrščanja × 3 iskanja (`''`, `  Y `, `xyz`) = 27
  primerov s pričakovanimi zaporedji iz `plan.md`. (K1, K3)
- [x] T09 — Testi nemutiranja (globoka kopija pred klicem `toEqual` po klicu; rezultat ni isti objekt),
  prazne zgodovine (vse kombinacije prazne) in zgodovine samo z zadetki + `misses` → prazno. (K4, K5)
- [x] T10 — SSR (`renderToStaticMarkup`) z D: `VSI 5`, `ZADETKI 2`, `BREZ ZADETKOV 3`; `VSI` ima
  `wf-btn-dark`, druga zavihka `wf-btn`; vrstice z izvirnimi številkami 1–5. SSR prazne zgodovine:
  `0 / 0 / 0` in `Seznam poskusov je še prazen.`; SSR samo z zadetki: `BREZ ZADETKOV 0`. (K2, K4, K5)
- [x] T11 — Regresija: z vrsticami `all` in `hits` matrike iz T08 preveri, da obstoječe vedenje filtrov
  `VSI` in `ZADETKI` ostane enako; obstoječi frontend testi ostanejo nespremenjeni in uspešni.
  (K2, K3, Z7; regresijsko preverjanje)
  Rezultat T08–T11: `npm test` → 4 datoteke, 101/101 testov uspešnih v prvem zagonu (27 matrika + 3 robni
  + 3 SSR novi; obstoječi testi nespremenjeni). Hook ob Edit testne datoteke: po dodanih uvozih vmesno
  opozorilo `no-unused-vars` (5 neuporabljenih uvozov), po dodanih testih `Oxlint uspešen`.

## Brskalniški preizkus (Playwright MCP: dejanski kliki)

Predpogoj: lokalni `npm run dev`, demo način, brez produkcijske baze in ključev, brez screenshotov.
Če MCP, zagon ali varnostna omejitev scenarij onemogoči, ga označi kot NEPREVERJEN in navedi oviro.

- [x] T12 — Začetek in nova ugibanja: prazna zgodovina `VSI 0` / `ZADETKI 0` / `BREZ ZADETKOV 0`,
  aktiven `VSI`, sporočilo prazne zgodovine. Zaporedoma vnesi `physics` (št. 1), `qwerty` (št. 2) in
  `zzzz` (št. 3). Pred nadaljnjim sklepanjem v seznamu dejansko preveri, da imata `qwerty` in `zzzz` v
  lokalni demo uganki 0 zadetkov in `physics` zadetek; če ne, to zabeleži in scenarij prilagodi. Po vsakem
  vnosu se števci ujemajo s seznamom. Ponovi `qwerty` (dvojnik): števci zavihkov in vnosne vrstice se ne
  spremenijo. Rešitve ne vnašaj. (K2, K4, K5, Z7)
- [x] T13 — Klik `BREZ ZADETKOV`: vidna samo `zzzz` (3) in `qwerty` (2) z izvirnima številkama; iskanje
  `  QW ` → samo `qwerty` (2); iskanje `xyz` → `Ni ujemajočih se poskusov.`; vsa tri razvrščanja; števci
  nespremenjeni. Pred vrnitvijo na `VSI` počisti iskalno polje (dodatna uporabničina zahteva ob
  potrditvi). Klik `VSI`: vidni vsi trije poskusi s številkami 1–3. (K1, K2, K3, K4, K5)
- [x] T14 — Obnova in menjava uganke: osvežitev strani obnovi zgodovino in števce, filter `VSI`;
  menjava uganke v arhivu (lokalni demo igralec) da števce nove seje in filter `VSI`. Če prijava ni na
  voljo, korak ostane nepreverjen. (K2, K5, Z7)
- [x] T15 — Prikaz pri 375 px (odprta stranska vrstica) in 1280 px: tretji zavihek in njegov števec sta
  dostopna, berljiva in brez prekrivanja. Po preizkusu `browser_close` in ustavitev samo procesov,
  zagnanih za preizkus. (K1, K2, Z1)

### Dejanski rezultati brskalniškega preizkusa (Playwright MCP, 2026-12-07)

Zagon: `npm run dev` kot background Bash task `bvcermpdc` (frontend :5173, backend :3001). Lokalni način
potrjen brez branja `.env`: `GET http://localhost:3001/api/health` → `databaseMode: "safe-local-hybrid"`.
Preverjanje prek MCP orodij `browser_navigate`, `browser_type`, `browser_click`, `browser_select_option`,
`browser_snapshot` (samo `aside`/`header`/dialog), `browser_evaluate` (samo DOM besedila, razredov in mer),
`browser_network_requests`, `browser_console_messages`, `browser_resize`, `browser_close`. Brez screenshotov.
Seja: MCP brskalnik ob začetku brez obstoječe zgodovine (prazna zgodovina, nova seja backenda v pomnilniku).

- T12: začetek `VSI 0` (`wf-btn-dark`), `ZADETKI 0`, `BREZ ZADETKOV 0`, sporočilo `Seznam poskusov je še
  prazen. …`. `physics` → vrstica `1 PHYSICS`, 3 zadetki; `qwerty` → `2 QWERTY`, 0; `zzzz` → `3 ZZZZ`, 0
  (dejansko preverjeno v seznamu, scenarija ni bilo treba prilagoditi). Števci po vnosih 1/1/0, 2/1/1, 3/1/2;
  vnosna vrstica `POSKUSI: 3 ZADETKI: 1 NATANČNOST: 33%`. Dvojnik `qwerty` → sporočilo `… je bila že uganjena!
  Števec poskusov se ni povečal.`; zavihki 3/1/2 in vnosna vrstica nespremenjeni.
- T13: `BREZ ZADETKOV` → `3 ZZZZ`, `2 QWERTY` (izvirni številki); iskanje `"  QW "` → samo `2 QWERTY`;
  `xyz` → `Ni ujemajočih se poskusov.`; s praznim iskanjem `hits` → ZZZZ, QWERTY; `alpha` → QWERTY, ZZZZ;
  `recent` → ZZZZ, QWERTY. Števci ves čas 3/1/2. Regresija `ZADETKI` → samo `1 PHYSICS`. Nato znova
  `BREZ ZADETKOV` + iskanje `"  QW "`, iskalno polje počiščeno (vrednost `""`, vidna ZZZZ in QWERTY), šele
  nato klik `VSI` → `3 ZZZZ`, `2 QWERTY`, `1 PHYSICS`, števci 3/1/2, vnosna vrstica nespremenjena.
- T14: izbran `BREZ ZADETKOV`, osvežitev strani → zgodovina 3 vrstic s številkami 1–3, števci 3/1/2,
  filter `VSI`, iskanje prazno, razvrščanje `recent`. Lokalni demo igralec (hitra demo prijava
  `Igralec (PLAYER)` iz prijavnega okna; račun `kripto_igralec` iz `backend/src/lib/store.ts`) prek
  `POST /api/auth/login` na lokalni backend (200). Pred menjavo izbran `BREZ ZADETKOV`; ARHIV → IZZIV 4 →
  `DAN 4`, `WIKI-DOC-0004`, števci 0/0/0, filter `VSI`, sporočilo prazne zgodovine, vnosna vrstica 0/0/0%.
- T15: v uganki 4 vneseni dejanski poskusi brez zadetkov (do 10). **Prvi poskus ni uspel:** mreža
  `1fr 1fr 1fr` z razredom `white-space: nowrap` pri 375 px: zavihki 73/100/164 px, `scrollWidth 350 >
  clientWidth 341`, tretji zavihek do x=367 (čez notranji rob); pri 1280 px stranska vrstica 320 px (mreža
  286 px): tretji zavihek do x=1307, čez stransko vrstico in rob okna (tri vsebine potrebujejo ≥340 px tudi pri
  enomestnih števcih). **Popravek** (samo lokalni inline slog v `GuessLogSidebar.tsx`, globalni CSS
  nespremenjen): vsebnik `display: flex; flexWrap: wrap; gap: 6`, vsi trije gumbi enako `flex: '1 1 auto'`.
  Po popravku (Vite HMR) 1280 px: `VSI 10` in `ZADETKI 0` v prvi vrstici, `BREZ ZADETKOV 10` v drugi vrstici
  čez vso širino (286 px), brez prelivanja (286/286) in prekrivanja. 375 px (odprta mobilna vrstica
  `mobile-open`): enako, 341/341, `documentElement.scrollWidth 375`, pisava 13,32 px, besedilo ni odrezano.
  Klik `BREZ ZADETKOV` po popravku → 10 vrstic (10 ZXZX … 1 QWERTY). Konzola: edina napaka 404
  `localhost:3001/favicon.ico` ob odprtju `/api/health` (ni povezana). `browser_close`; ustavljen samo task
  `bvcermpdc` (TaskStop uspešen).
- Stranski učinek: MCP strežnik je samodejno zapisal DOM izpise (posnetke drevesa dostopnosti `page-*.yml`,
  ne zaslonske slike) in dnevnike konzole v `.playwright-mcp/` v korenu repozitorija (mapa ni v `.gitignore`).
  Izvedbeni agent jih ni brisal: `rm` ni bil poskušen; po deny pravilu `Bash(rm *)` v `.claude/settings.json`
  ga agent ni smatral za dovoljenega. Po koncu izvedbe je koordinator z dovoljenim orodjem za urejanje
  datotek (`apply_patch`) v enem posegu odstranil samo 34 datotek `.playwright-mcp/page-2026-12-07T10-03..07*.yml`
  te izvedbe, brez shell obvoza in brez sprememb varnostnih nastavitev. Mapa po tem ni več med spremembami
  v `git status`.

## Dokumentacija

- [x] T16 — Vpiši `### US-17: Filtriranje neuspešnih ugibanj` v `docs/05-uporabniske-zgodbe.md` po
  obstoječi strukturi (Povezana funkcionalnost, Uporabniška vloga, Uporabniška zgodba, Pogoji
  sprejemljivosti z istimi petimi potrjenimi kriteriji K1–K5, Specifikacija s povezavami na
  `spec.md`/`plan.md`/`tasks.md`) ter uskladi uvodno število zgodb (16 → 17). Brez drugih sprememb.
  (K1–K5)

## Preverjanje pred oddajo (vsak ukaz samostojno)

- [x] T17 — `npm run lint` (brez izklapljanja pravil). (K1–K5, Z7; regresijsko preverjanje)
  Rezultat (po popravku T15): ukaz končan brez napak in brez izpisanih opozoril.
- [x] T18 — `npm test` (brez izklapljanja testov). (K1–K5, Z7; regresijsko preverjanje)
  Rezultat (po popravku T15): 4 testne datoteke, 101/101 uspešnih.
- [x] T19 — `npm run build`. (K1–K5, Z7; regresijsko preverjanje)
  Rezultat: `prisma generate`, `tsc -b`, `vite build` (1981 modulov) in `build-backend.mjs` uspešni.
- [x] T20 — `git diff --check`. (K1–K5, Z7; procesni pogoj)
  Rezultat: brez izpisa (ni napak presledkov).
- [x] T21 — Končni pregled diffa in `git status`: spremenjene samo `src/utils/guess-log.ts`,
  `GuessLogSidebar.tsx`, `scripts/frontend.test.tsx`, `docs/05-uporabniske-zgodbe.md` in datoteke v
  `docs/specs/002-guess-filter/`; brez tujih ali nenamernih sprememb. Poročilo loči Vitest (funkcije/SSR)
  od MCP klikov in navede nepreverjeno. (K1–K5, Z7; procesni pogoj)
  Prvi pregled (po T20) je pokazal dodatno nesledeno `?? .playwright-mcp/` (glej stranski učinek pri T15).
  Končni pregled po koordinatorjevem čiščenju: `git status --short --branch` → `## feature/guess-filter`,
  M `docs/05-uporabniske-zgodbe.md`, M `scripts/frontend.test.tsx`,
  M `src/components/sidebar/GuessLogSidebar.tsx`, ?? `docs/specs/002-guess-filter/`,
  ?? `src/utils/guess-log.ts`; `git diff` vsebuje samo pričakovane spremembe; `git diff --check` brez izpisa.
  `dist/` iz gradnje je v `.gitignore`. Brez tujih ali nenamernih sprememb.

## Dnevnik izvedbe (2026-12-07)

- Projektni setup Claude Code: `.claude/settings.json` (allow seznam točnih npm/git ukazov, deny pravila za
  skrivnosti, `PreToolUse` `check-command.mjs`, `PostToolUse` `lint-file.mjs`), projektni Playwright MCP.
  Skilla `minigame-gameplay` in `minigame-verify` uspešno naložena prek orodja Skill na začetku seje.
  Model: Claude Opus 5.5 (`claude-opus-5-5`). Brez podagentov.
- Normalni koraki implementacije: T03 (Write), T04–T06 (5 Edit), testi T08–T10 (2 Edit), T16 (2 Edit).
  Ločeno od ciklov popravkov: 3 vmesni izpisi hooka `no-unused-vars` (2× sidebar, 1× test) zaradi uvoza pred
  uporabo; izginili so ob naslednjem načrtovanem urejanju in ne štejejo kot popravek.
- Cikli vsebinskih popravkov po prvem poskusu: **1** — popravek postavitve (2 Edit v `GuessLogSidebar.tsx`)
  po neuspešnem brskalniškem preverjanju T15 (prelivanje mreže `1fr 1fr 1fr` pri 375 in 1280 px).
  Popravkov po neuspešnem celotnem `npm test` ali `npm run lint`: 0 (oba uspešna v prvem zagonu).
- Vsebinski ročni posegi človeka med implementacijo: 0. Ročne odobritve orodij (npr. MCP, TaskStop) agent ne
  more zaznati — metrika ni znana.
- Usmeritve koordinacijskega agenta po začetnem izvedbenem naročilu: 1 (dokončanje evidence in T21).
  Koordinator je opravil še 1 čiščenje samodejnih MCP izpisov (34 datotek v enem posegu z `apply_patch`) in
  bralni pregled (`rg` za `SortOrder`/`FilterMode`); aplikacijske kode ni urejal. Predhodno načrtovanje
  spec/plan/tasks ni šteto.
- Opažene pomanjkljivosti navodil: (1) AGENTS.md in naročilo predpisujeta Grep/Glob, ki ju inicializacija
  orodij te seje ni vsebovala (na voljo Read/Edit/Write), shell grep pa ni dovoljen — iskanje uporabnikov
  tipov agent ni mogel izvesti celovito (nadomestek: branje uvoznikov + `tsc -b`; končno potrdil koordinator).
  (2) Playwright MCP piše DOM izpise v `.playwright-mcp/` v korenu, ki ni v `.gitignore`; navodila ne določajo
  izhodne mape niti čiščenja. (3) Vir demo računov in način potrditve lokalnega načina brez branja `.env`
  nista dokumentirana. (4) Plan je predpostavil mrežo `1fr 1fr 1fr` brez upoštevanja širine stranske vrstice
  (320 px na namizju) in `white-space: nowrap` razreda `wf-btn`; napako je ujel šele brskalniški preizkus.
  (5) Hook vrne blokirajoče opozorilo za vmesno stanje, ko je uvoz dodan v ločenem Edit pred uporabo.
- Predlogi konkretnih besedil (samo predlog; navodila, skilli in konfiguracije niso spremenjeni):
  - AGENTS.md, razdelek Senzorji: »Pred prvim klicem Playwright MCP preveri, kam strežnik zapisuje začasne DOM
    izpise in dnevnike; izberi izhodno mapo zunaj repozitorija. Če to ni mogoče, izpise po preizkusu
    navedi v poročilu in jih ne dodajaj v oddajo.«
  - AGENTS.md, razdelek Lokalni zagon: »Lokalni demo način potrdi brez branja `.env` z
    `GET http://localhost:3001/api/health`; zahtevan je `databaseMode: "safe-local-hybrid"`. Za prijavljenega
    igralca uporabi hitro demo prijavo v UI (`Igralec (PLAYER)`); demo računi so v `backend/src/lib/store.ts`.«
  - AGENTS.md, razdelek Senzorji: »Če Grep/Glob v seji nista na voljo, to navedi kot omejitev, preberi znane
    uvoznike z Read in se zanesi na `npm run build`; ne uporabljaj nedovoljenih shell ukazov za iskanje.«
  - `minigame-verify`, razdelek 4: »Pri spremembah zavihkov ali števcev izmeri prelivanje (`scrollWidth` proti
    `clientWidth`) z realnimi dvomestnimi števci pri 375 px in pri namizni širini stranske vrstice.«
  - `minigame-gameplay`, razdelek 3: »Uvoz in njegovo prvo uporabo združi v eno smiselno urejanje, da lint
    hook ne vrača vmesnih opozoril `no-unused-vars`.«

## Zaključna faza (2026-12-09)

- Uporabnica je izrecno odobrila razširitev obsega T21: dopolnitvi `.claude/skills/minigame-verify/SKILL.md`
  (MCP izpisi zunaj repozitorija; prelivanje z dvomestnimi števci) in `.claude/skills/minigame-gameplay/SKILL.md`
  (uvoz in uporaba v istem urejanju). Aplikacijska koda ni spremenjena.
- Dopolnitvi sta izvedeni. Claude Code v neinteraktivni seji ni odobril treh Edit klicev na skilla;
  izrecno naročene dokumentacijske spremembe je zato s svojim orodjem `apply_patch` izvedel koordinator
  Codex. Dodana so navodila za zunanje začasne MCP izpise (tudi izrecne poti), meritve prelivanja z
  dvomestnimi števci ter skupno urejanje uvozov in uporabe. Varnostne nastavitve in hooki niso spremenjeni.
  Končni obseg T21 je devet datotek: prvotnih sedem in oba navedena skilla.
- `.mcp.json` ostaja nespremenjen in nima `--output-dir`. Pred prihodnjim brskalniškim preizkusom je treba
  zagotoviti zunanjo izhodno mapo aktivnega strežnika, npr. z `--output-dir` ali okoljsko spremenljivko
  `PLAYWRIGHT_MCP_OUTPUT_DIR`; samo dopolnitev skilla ne spremeni zagona strežnika.
- Skilla `minigame-gameplay` in `minigame-verify` uspešno naložena prek orodja Skill. Model: Claude Opus 5.5
  (`claude-opus-5-5`). Koordinator Codex je dopolnil skilla in ta zapis; njegov natančni identifikator
  modela v seji ni izpostavljen. Brez podagentov in brez novih brskalniških klicev ali zagona aplikacije.
- Ponovljena preverjanja (vsak ukaz samostojno iz korena): `npm run lint` brez napak in opozoril;
  `npm test` 4 datoteke, 101/101; `npm run build` uspešen (`prisma generate`, `tsc -b`, `vite build`
  1981 modulov, `build-backend.mjs`); `git diff --check` brez napak. Dodatno so pregledane tudi nove
  nesledene datoteke. Pregled kode ni pokazal napake; K1–K5 in dokumentirani odmik postavitve se ujemajo
  s specifikacijo in načrtom. YAML `name`/`description` v obeh skillih je ohranjen.
- Brskalniški scenariji niso ponovljeni; podatki MCP v T12–T15 so iz 2026-12-07. Metrike izvedbe v dnevniku
  zgoraj ostanejo zgodovina; ta faza ni nov cikel popravkov aplikacije. Takrat sta bila dvomestna `VSI`
  in `BREZ ZADETKOV`, `ZADETKI` pa 0; novi scenarij z vsemi tremi dvomestnimi števci še ni izveden.
  Samo sprejetje poročila ni bilo obravnavano kot potrditev ročnega pregleda. Uporabnica je nato
  9. 12. 2026 izrecno potrdila uspešen ročni pregled US-17 in zaključek T22.

## Ročni pregled

- [x] T22 — Končni ročni pregled in potrditev uporabnice. (K1–K5, Z7; procesni pogoj)
  Uporabnica je 9. 12. 2026 sporočila, da je ročni pregled US-17 uspešno opravljen, in izrecno potrdila T22.
