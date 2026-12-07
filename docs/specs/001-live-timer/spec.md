# US-16: Prikaz porabljenega časa med igro — specifikacija

Status: potrjeno, implementirano in preverjeno; uporabničin ročni pregled potrjen 6. 12. 2026.
Zgodba je zapisana v [`docs/05-uporabniske-zgodbe.md`](../../05-uporabniske-zgodbe.md#us-16-prikaz-porabljenega-časa-med-igro);
spodnji kriteriji izhajajo iz uporabničinega naročila. Naloge: `tasks.md`.

## Zgodba

Kot igralec želim med reševanjem videti porabljeni čas, da lahko spremljam trajanje igre.

## Zahteve (potrjene z naročilom)

- Z1: Med igro je v `StatsRibbon` viden porabljeni čas v obliki `mm:ss`.
- Z2: Med aktivno igro se prikaz sproti posodablja.
- Z3: Vir je obstoječi `game.durationSeconds` iz `useGame`/`usePlayTimer`; brez novega časovnika,
  intervala ali kopije stanja.
- Z4: Ob zmagi se čas ustavi; prikaz med igro in čas v povzetku zmage (`WinModal`) sta enaka.
- Z5: Druge funkcije (ugibanje, namigi, zadetki, povzetek, deljenje, shranjevanje) ostanejo nespremenjene.

## Merljivi kriteriji

| ID | Kriterij | Merilo |
| --- | --- | --- |
| K1 | Oblika `mm:ss` | `0 → 00:00`, `59 → 00:59`, `60 → 01:00`, `125 → 02:05`, `6000 → 100:00` (P2) |
| K2 | Sprotno posodabljanje | V ospredju odčitka, oddaljena vsaj 2 s, narasteta skladno z dejanskim razmikom ±1 s; razmik vključuje trajanje MCP klicev |
| K3 | Isti vir podatka | Pregled diffa: brez novega `setInterval`/`setTimeout`/`useState` za čas; prop izhaja iz `game.durationSeconds` |
| K4 | Ustavitev ob zmagi | Po zmagi sta vrednosti v vrstici in v `WinModal` enaki in ostaneta nespremenjeni po ≥2 s |
| K5 | Enak format | Vrstica in `WinModal` uporabljata isto funkcijo za oblikovanje |
| K6 | Brez regresij | `npm run lint`, `npm test`, `npm run build` uspejo; obstoječi testi niso izklopljeni |

## Meje obsega

- V obsegu: prikaz v `StatsRibbon`, prenos propa `App → InputBar → StatsRibbon`, skupna funkcija formata.
- Izven obsega: spremembe `useGame`, `usePlayTimer`, backenda, shrambe (`storage.ts`), podatkovnega modela,
  odvisnosti, CI/CD in produkcije; premor, samodejno shranjevanje časa, kompenzacija časa v skritem zavihku.
- Obstoječe merjenje se ohrani: čas teče tudi med odprtimi modalnimi okni; v skritem zavihku velja
  obstoječe vedenje `setInterval` (brskalnik ga lahko upočasni).

## Robni primeri (vedenje iz trenutne kode)

- Začetek: dokler ni uganke (`puzzle === null`), je `isActive` false in vrednost 0 → `00:00`.
- Nalaganje/menjava uganke (`loadPuzzle`): `loading` ustavi interval; nato `setDurationSeconds` nastavi
  shranjeno vrednost (API: `session.durationSeconds`, statično: `saved.durationSeconds` ali 0).
- Obnova: prikaže se **shranjeni** čas, ne nujno zadnja prikazana vrednost. Zapis poteka ob igralnih akcijah,
  zato se sekunde po zadnji akciji izgubijo (obstoječa semantika, ne spreminja se).
- Že rešena uganka ob nalaganju: `isWon` true → interval ne teče, prikaz kaže shranjeni čas.
- Zmaga v API načinu: strežniku se pošlje `durationSeconds` ob oddaji ugibanja; med čakanjem na odgovor
  lokalni čas teče naprej. Prikaz in `WinModal` sta enaka (isto stanje), shranjeni čas na strežniku je
  lahko za zakasnitev odgovora manjši. To je omejitev, ne del naloge.
- Zmaga v statičnem načinu: `savePuzzleProgress` in `setIsWon` uporabita isto vrednost → shranjeno = prikazano.

## Ugotovljene omejitve zunaj prikaza (samo poročilo)

- Če `loadPuzzle` ob menjavi spodleti, ostane prejšnja `puzzle` ne-null in `loading` false, zato interval
  ponovno teče med prikazom `ErrorScreen`.
- V skritem zavihku lahko upočasnjen `setInterval` šteje manj sekund od dejanskega časa.

## Odločitve o predlogih

- P1 — zavrnjen: med nalaganjem/napako se ne prikaže `--:--`; brez vrednosti `null` in brez novih
  pogojev za prikaz. Prikaz vedno kaže trenutni `durationSeconds`.
- P2 — potrjen: pri ≥100 minutah se ohrani trenutni format; minute imajo najmanj dve mesti,
  brez omejitve navzgor (`6000 → 100:00`).
