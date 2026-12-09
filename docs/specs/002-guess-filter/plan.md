# US-17: Filtriranje neuspešnih ugibanj — tehnični načrt

Status: POTRJENO in IZVEDENO (T01–T21 v `tasks.md` zaključeni), čaka končni ročni pregled (T22). Vrstni red je bil
upoštevan: potrditev plana → potrditev `tasks.md` → šele nato prva sprememba aplikacijske kode.

Odstopanje od načrta (ugotovljeno v MCP scenariju 8, T15): mreža `1fr 1fr 1fr` se ni prilegala (stranska
vrstica 320 px na namizju; tri besedila z `nowrap` potrebujejo ≥340 px). Uporabljen lokalni inline slog v
`GuessLogSidebar.tsx`: `display: flex`, `flexWrap: 'wrap'`, gumbi `flex: '1 1 auto'`. Globalni CSS ni spremenjen.
Ostale točke načrta so izvedene, kot so opisane spodaj (razdelka „prihodnji“ sta zdaj izvedena).

## Podatkovni tok (nespremenjen vir)

```
useGame.guesses (API seja ali localStorage v rezervnem načinu; hits določi strežnik po ADR 0003)
  → App: <GuessLogSidebar guesses={game.guesses} />                  (brez sprememb)
     → lokalno stanje: filterMode ('all' | 'hits' | 'misses'), filterText, sortOrder
     → števci iz celotnega guesses: VSI, ZADETKI (hits > 0), BREZ ZADETKOV (hits === 0)
     → getVisibleGuesses(guesses, filterMode, filterText, sortOrder)   (nova čista funkcija)
     → orderMap iz celotnega guesses (timestamp naraščajoče)           (ostane v komponenti)
     → <GuessLogRow orderNumber={orderMap.get(id)} />                  (brez sprememb)
```

## Datoteke

| Datoteka | Sprememba |
| --- | --- |
| `src/utils/guess-log.ts` (nova) | Tipa `SortOrder` in `FilterMode` (razširjen z `'misses'`) ter `getVisibleGuesses`: obstoječa logika filtra, iskanja in razvrščanja prenesena nespremenjena; dodan pogoj `'misses'` → izloči `hits !== 0`. Vrne novo tabelo, vhoda ne spreminja. |
| `src/components/sidebar/GuessLogSidebar.tsx` | Uvoz funkcije in tipov; `export type { SortOrder, FilterMode }` ohrani obstoječa izvoza (tudi prek `components/index.ts`). Mreža zavihkov `1fr 1fr 1fr` (izvedeno: prelomljiva `flex` vrstica, glej odstopanje), tretji gumb `BREZ ZADETKOV {n}` z obstoječimi razredi `wf-btn`/`wf-btn-dark` in slogom. `orderMap`, sporočila in razvrstitev JSX ostanejo. |
| `scripts/frontend.test.tsx` | Nov `describe('US-17: …')` po obstoječih vzorcih (relativni uvozi, `test.each`, `renderToStaticMarkup`). |

Ne spreminjamo: `useGame.ts`, `App.tsx`, `GuessLogRow.tsx`, `types/game.ts`, `index.css`, backend, shrambe,
odvisnosti in konfiguracij. Funkcija je v `src/utils/`, ker komponentna datoteka z izvozom ne-komponente
sproži `react/only-export-components` iz `.oxlintrc.json`; izvoz tipov to pravilo dovoljuje. Ob
implementaciji se z Grep preverijo vsi uporabniki `SortOrder`/`FilterMode`. Drugega refaktoriranja ni.

## Avtomatski testi (Vitest, okolje node, brez novih odvisnosti)

Podatki: zgodovina D iz `spec.md`, podana obrnjeno (najnovejši prvi) kot v `useGame`.

**Matrika `getVisibleGuesses`** — `test.each` čez 3 filtre × 3 razvrščanja × 3 iskanja (27 primerov);
pričakovana zaporedja besed (v oklepaju izvirna številka, ki jo preveri SSR/MCP, ne funkcija):

| Filter | Razvrščanje | Iskanje `''` | Iskanje `  Y ` (trim, velikost črk) | `xyz` |
| --- | --- | --- | --- | --- |
| all | recent | zebra(5), apple(4), theory(3), germany(2), physics(1) | theory, germany, physics | prazno |
| all | hits | physics, theory, zebra, apple, germany | physics, theory, germany | prazno |
| all | alpha | apple, germany, physics, theory, zebra | germany, physics, theory | prazno |
| hits | recent | theory, physics | theory, physics | prazno |
| hits | hits | physics, theory | physics, theory | prazno |
| hits | alpha | physics, theory | physics, theory | prazno |
| misses | recent | zebra, apple, germany | germany | prazno |
| misses | hits | zebra, apple, germany | germany | prazno |
| misses | alpha | apple, germany, zebra | germany | prazno |

Dodatni testi:

- Nespremenljivost: globoka kopija vhoda pred klicem je po klicu `toEqual` vhodu; rezultat ni isti objekt.
- Prazna zgodovina: vsaka kombinacija vrne prazno tabelo.
- Samo zadetki (physics, theory) + `misses` → prazno.
- SSR `GuessLogSidebar` z D: vsebuje `VSI 5`, `ZADETKI 2`, `BREZ ZADETKOV 3`; `VSI` ima `wf-btn-dark`,
  druga zavihka `wf-btn`; vrstice imajo izvirne številke 1–5.
- SSR s prazno zgodovino: `VSI 0`, `ZADETKI 0`, `BREZ ZADETKOV 0` in sporočilo `Seznam poskusov je še prazen.`
- SSR z zgodovino samo z zadetki: `BREZ ZADETKOV 0`.

SSR prikaže le privzeto stanje (klikov ni). Preklop zavihka, ohranitev številk ob preklopu in sporočilo
`Ni ujemajočih se poskusov.` v izbranem filtru se preverijo s Playwright MCP.

## Playwright MCP scenariji (prihodnji, brez screenshotov)

Predpogoj: lokalno `npm run dev`, demo način brez produkcijske baze in ključev, izolirana seja.
Orodja: `browser_navigate`, `browser_type`, `browser_click`, `browser_select_option`, `browser_snapshot`
(omejen na `aside`), `browser_resize`, `browser_close`.

1. **Začetek:** odpri `http://localhost:5173`; zavihki `VSI 0`, `ZADETKI 0`, `BREZ ZADETKOV 0`, aktiven `VSI`,
   sporočilo za prazno zgodovino (K2, K5).
2. **Poskusi:** vnesi `physics` (zadetek) in dve besedi brez zadetkov (npr. `qwerty`, `zzzz`); ne vnašaj
   rešitve. Števci se ujemajo s seznamom; števci v vnosni vrstici ostanejo enaki kot prej (Z7).
3. **Filter:** klik `BREZ ZADETKOV` → vidni samo poskusi z 0, z izvirnimi številkami 2 in 3 (K1, K4).
4. **Kombinacije:** iskanje `  QW ` → samo `qwerty`, števci nespremenjeni; iskanje `xyz` →
   `Ni ujemajočih se poskusov.`; vsa tri razvrščanja prek `browser_select_option` (K2, K3, K5).
5. **Nazaj na VSI:** vidni vsi poskusi s številkami 1–3 (K4).
6. **Obnova:** ponovno naloži stran; zgodovina in števci se obnovijo, filter je `VSI` (obstoječe vedenje
   ob odmontiranju, ne nova zahteva).
7. **Menjava uganke:** v arhivu izberi drugo uganko (gost ima le današnjo; sicer lokalni demo igralec);
   števci ustrezajo novi seji, filter `VSI`. Če prijava ni na voljo, korak ostane nepreverjen.
8. **Berljivost:** `browser_resize` 375 px (odpri stransko vrstico na mobilnem) in 1280 px; tretji zavihek
   je berljiv in se ne prekriva. Če ni, se poseg v slog predlaga v `tasks.md` v okviru sidebarja.
9. `browser_close`; ustavi samo procese, zagnane za preizkus; morebitnih izpisov ne dodajaj v repozitorij.

## Ukazi pred oddajo (prihodnji)

`npm run lint`, `npm test`, `npm run build`, `git diff --check`, nato pregled diffa in `git status`.

## Orodje

Claude Code, model `claude-opus-5-5`, projektni skill `minigame-gameplay` (naložen prek orodja Skill).
