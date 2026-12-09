---
name: minigame-gameplay
description: Uporabi pri dodajanju ali spreminjanju igralnih funkcionalnosti v minigame, kot so prikaz seje, ugibanje, namigi in zaključek igre. Vodi izvedbo po potrjeni uporabniški zgodbi z uporabo obstoječega stanja in komponent.
---

# Dodajanje igralne funkcionalnosti

Poti v tem skillu so relativne glede na koren repozitorija. Upoštevaj `AGENTS.md`.

## 1. Določi zahtevano vedenje

- Preberi potrjeno zgodbo, njene sprejemne kriterije in povezane specifikacije/ADR-je
  na lokacijah iz `AGENTS.md`. Če nova zgodba še ni zapisana v dokumentu 05,
  uporabi uporabnikovo potrjeno besedilo; manjkajočih kriterijev ne razglasi za potrjene.
- Primerjaj kriterije s trenutno kodo. Loči novo vedenje od že obstoječega in določi
  najmanjši potreben poseg. Obstoječih pomanjkljivosti ne odpravljaj zunaj naročenega obsega.

## 2. Sledi podatkom od stanja do prikaza

- Začni v `src/App.tsx`: povezuje `useGame`, igralne komponente in `ModalsLayer`.
- V `src/hooks/useGame.ts` preveri izvor podatkov, akcije in obnovo v `loadPuzzle`.
  `guesses`, `revealedTokenIds`, `isWon` in števci namigov že opisujejo trenutno sejo.
- Za čas uporabi obstoječi `durationSeconds`, ki ga `useGame` dobi iz `usePlayTimer`.
  Za dodaten prikaz časa ne ustvarjaj drugega intervala ali ločene kopije stanja.
- Preveri tipe v `src/types/game.ts` ter obstoječe props komponente, ki jo spreminjaš.
  Podatek posreduj po obstoječi poti, namesto da bi ga komponenta ponovno pridobivala.
- Za prikaz seje preglej `InputBar.tsx` in `StatsRibbon.tsx` v `src/components/input/`;
  za zgodovino `src/components/sidebar/`, za članek `src/components/document/`,
  za povzetek `src/components/modals/WinModal.tsx`.

## 3. Izvedi najmanjšo spremembo

- Povezane uvoze in njihovo uporabo, kadar je mogoče, dodaj v istem smiselnem urejanju,
  da `PostToolUse` lint hook ne javlja začasnih opozoril `no-unused-vars`.
  Linta, pravil in hooka zaradi vmesnih opozoril ne izklapljaj.
- Ponovno uporabi obstoječe komponente, tipe, `src/utils/game-rules.ts` in sloge
  iz `src/index.css`. Izračunljive vrednosti izpelji iz obstoječega stanja.
- Ohrani API način in rezervni statični način v `useGame`; sprememba prikaza sama
  po sebi ne zahteva nove API poti, shrambe ali spremembe podatkovnega modela.
- Pri posegu v pravila preveri tudi `backend/src/routes/game.routes.ts`,
  `backend/src/utils/game-engine.ts` in `backend/src/utils/masking.ts`.
  Strežnik ostane pristojen za preverjanje ugibanj in potrditev zmage v API načinu.
- Ohrani preprečevanje podvojenih ugibanj brez povečanja števca, omejitve namigov
  in pogoj zmage z razkritjem vseh ciljnih besed naslova. Ne razkrivaj skritih
  odgovorov v novih props ali API podatkih pred zmago.
- Pri igralnih MCP orodjih v `mcp-server/` uporabi obstoječi lokalni HTTP API, ne kopije
  igralnega pogona. Pred akcijo preveri identiteto PLAYER prek `/api/auth/me`; uporabljaj
  samo sejo tega uporabnika in zavrni nadaljevanje kot gost. Ohranitev maskiranja ter
  omejitev neatomarnega preverjanja identitete preveri po `mcp-server/README.md`.

## 4. Preveri rezultat

- Za vsak sprejemni kriterij določi konkreten test ali brskalniški korak.
  Uporabi `minigame-verify` za izvedbo preverjanj in poročanje.
- Preglej začetno stanje, stanje po akciji in zaključeno igro, kolikor jih sprememba zadeva.
  Pri prikazu časa primerjaj prikaz med igro s časom v obstoječem povzetku zmage.
