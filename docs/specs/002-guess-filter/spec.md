# US-17: Filtriranje neuspešnih ugibanj — specifikacija

Status: POTRJENO in IZVEDENO (T01–T21 zaključeni), čaka končni ročni pregled uporabnice (T22). Zgodba je zapisana v
[dokumentu 05](../../05-uporabniske-zgodbe.md) kot US-17 (z izrecno uporabničino razširitvijo obsega).
Tehnični načrt: `plan.md`; dejanski rezultati preverjanj: `tasks.md`.

Dejanski rezultati: K1–K5 in Z7 preverjeni z Vitest (čiste funkcije + SSR, primer D) in s Playwright MCP
(dejanski kliki v lokalnem demo načinu). Z1 „enak slog“ velja (isti razredi in inline slog vseh treh
zavihkov); postavitev zavihkov je zaradi širine zamenjana iz mreže v prelomljivo vrstico (glej T15).

## Zgodba (potrjena)

Kot igralec želim prikazati samo ugibanja brez zadetkov, da lahko pregledam neuspešne poskuse.

- Vloga: Gost, Registriran igralec.
- Povezano: funkcionalnost 3 (interaktivni dokument) in stranska vrstica WF-01 (filtra VSI/ZADETKI).

## Izhodišče v kodi

`src/components/sidebar/GuessLogSidebar.tsx` že ima zavihka `VSI` in `ZADETKI` s števcema iz celotnega
`guesses`, iskanje z `trim` in neobčutljivostjo na velikost črk, razvrščanja `recent`, `hits` in `alpha`,
zaporedne številke iz celotne zgodovine ter dve sporočili za prazen seznam. Novo je le tretje stanje
filtra s števcem. Po ADR 0003 število zadetkov določi strežnik (oz. rezervni statični način); filter
uporablja samo že prejeti `hits` in ne razkriva novih podatkov.

## Zahteve

- Z1: Tretji zavihek `BREZ ZADETKOV {n}` za `VSI` in `ZADETKI`, z enakim slogom in izbiro.
- Z2: Izbran zavihek prikaže samo poskuse z `hits === 0`.
- Z3: `n` šteje poskuse z `hits === 0` v celotnem `guesses` trenutne seje, neodvisno od iskanja.
- Z4: Filter deluje z obstoječim iskanjem in vsemi tremi razvrščanji brez spremembe njihove logike.
- Z5: Vrstice ohranijo izvirne zaporedne številke; `guesses` se ne spreminja.
- Z6: Prazni rezultati uporabijo obstoječi sporočili; privzeti filter je `VSI`.
- Z7: Ugibanje, dvojniki, namigi, klik na vrstico, števci vnosne vrstice, zmaga in obnova ostanejo enaki.

## Primer D

Izvirne zaporedne številke (`timestamp` naraščajoče). Vhod `guesses` v testih je lahko obrnjen
(najnovejši prvi, kot ga gradi `useGame`); rezultat ne sme biti odvisen od tega.

| Št. | `word` | `hits` | `timestamp` |
| --- | --- | --- | --- |
| 1 | physics | 12 | 1000 |
| 2 | germany | 0 | 2000 |
| 3 | theory | 4 | 3000 |
| 4 | apple | 0 | 4000 |
| 5 | zebra | 0 | 5000 |

## Merljivi kriteriji sprejemljivosti

| ID | Kriterij | Merilo in primer (D) |
| --- | --- | --- |
| K1 | `BREZ ZADETKOV` prikaže samo `hits === 0` | Razvrščanje `recent`: zebra, apple, germany; physics in theory nista prikazana. |
| K2 | Števec v celotni seji, neodvisen od iskanja, skladen z obstoječima | `VSI 5`, `ZADETKI 2`, `BREZ ZADETKOV 3`; enako pri iskanju `ger`, `xyz` in vsakem razvrščanju. Velja VSI = ZADETKI + BREZ ZADETKOV. Prazna zgodovina: 0 / 0 / 0. |
| K3 | Deluje z iskanjem in vsemi razvrščanji | `recent` in `hits`: zebra, apple, germany; `alpha`: apple, germany, zebra. Iskanje `  Y ` vrne samo germany (physics in theory imata zadetke). |
| K4 | Izvirne številke in celotna zgodovina | Vrstice: zebra 5, apple 4, germany 2 (ne 1–3). Po vrnitvi na `VSI` je vidnih vseh 5 vrstic s številkami 1–5; `guesses` je nespremenjen. |
| K5 | Obstoječa sporočila; privzeto `VSI` | Prazna zgodovina: `Seznam poskusov je še prazen. …`. Samo zadetki (physics, theory) ali iskanje `xyz`: `Ni ujemajočih se poskusov.` Ob prvem prikazu ima `VSI` razred `wf-btn-dark`, druga zavihka `wf-btn`. |

Regresija (Z7): `VSI` in `ZADETKI` vračata enake rezultate kot pred spremembo; lint, testi in gradnja uspejo
brez izklapljanja pravil ali testov.

## Omejitve

- V obsegu: prikaz zgodovine v `GuessLogSidebar.tsx`, nova čista funkcija in testi (glej `plan.md`).
- Izven obsega: `useGame`, `App.tsx`, `GuessLogRow.tsx`, `GuessItem`, backend, shramba, podatkovni model,
  odvisnosti, konfiguracije, varnost, CI/CD, produkcija in drugi dokumenti, tudi vpis US-17 v dokument 05.
- Brez novih pravil ponastavitve ali shranjevanja izbire: filter ostane lokalno stanje komponente kot
  `filterText` in `sortOrder`. Med `loadPuzzle` `App` izriše `LoadingScreen` in stransko vrstico odmontira,
  zato se ob osvežitvi ali menjavi uganke izbire vrnejo na privzete; to obstoječe vedenje se ohrani.
- Ponovljeno ugibanje se ne zabeleži (obstoječe pravilo), zato ne vpliva na števec.
