# US-16: Prikaz porabljenega časa med igro — tehnični načrt

Status: potrjeno, implementirano in preverjeno; uporabničin ročni pregled potrjen 6. 12. 2026. Potek in dokazi: `tasks.md`.
Odločitvi: P1 zavrnjen (brez `--:--`, `null` ali novih pogojev za prikaz); P2 potrjen
(minute najmanj dve mesti, tudi `100:00`).

## Podatkovni tok

```
usePlayTimer (obstoječi setInterval 1 s, isActive = !isWon && !loading && puzzle)
  → useGame.durationSeconds
  → App: <InputBar durationSeconds={game.durationSeconds} />   (novo)
       → <StatsRibbon durationSeconds={...} />                 (novo) → formatDuration → "ČAS: mm:ss"
  → App: <ModalsLayer durationSeconds={...} /> → WinModal      (obstoječe) → formatDuration
```

Oba prikaza bereta isto stanje v istem renderju, zato sta po zmagi (interval ustavljen) enaka.

## Predvidene datoteke in spremembe

| Datoteka | Sprememba |
| --- | --- |
| `src/utils/format-duration.ts` (nova) | Izvožena `formatDuration(seconds)`, prenesena nespremenjena iz `WinModal.tsx` |
| `src/components/modals/WinModal.tsx` | Odstrani privatno `formatDuration`, uvozi jo iz `@/utils/format-duration` |
| `src/components/input/StatsRibbon.tsx` | Prop `durationSeconds: number`; nov čip `ČAS: <strong>mm:ss</strong>` z obstoječim slogom `wf-box` |
| `src/components/input/InputBar.tsx` | Prop `durationSeconds: number` v `InputBarProps`, posredovan v `StatsRibbon` |
| `src/App.tsx` | `durationSeconds={game.durationSeconds}` na `InputBar` |
| `scripts/frontend.test.tsx` | Novi testi (spodaj) |
| `src/index.css` (samo po potrebi) | Minimalen prelom čipov, če dodani čas povzroči prekrivanje na ozkem zaslonu |

Ne spreminjamo: `useGame.ts`, `usePlayTimer.ts`, `storage.ts`, backend, odvisnosti, konfiguracije.
Čip ne dobi `aria-live`, da bralniki zaslona ne bi vsako sekundo brali vrednosti.
P1 je zavrnjen, zato prop ostane `number` brez možnosti `null` in brez privzete vrednosti.

## Avtomatski testi (Vitest, obstoječe konvencije)

V `scripts/frontend.test.tsx` (okolje `node`, `renderToStaticMarkup`, uvozi prek relativnih poti):

- `test.each` za `formatDuration`: `0 → 00:00`, `59 → 00:59`, `60 → 01:00`, `125 → 02:05`, `6000 → 100:00` (K1, P2).
- `StatsRibbon` z `durationSeconds={125}` izpiše `ČAS` in `02:05` (Z1).
- `InputBar` z `durationSeconds={60}` v izpisu vsebuje `01:00` (prenos propa).
- `WinModal` in `StatsRibbon` z isto vrednostjo 125 izpišeta `02:05` (K5). Pregledani `Modal`
  ne uporablja portala; njegovi učinki se pri statičnem izrisu ne izvedejo.

K2 (štetje) in K4 (ustavitev) zahtevata izvajanje hooka s časovniki; projekt nima DOM okolja za teste
hookov, zato se preverita v brskalniku. Novih odvisnosti ne dodajamo.

Ukazi pred oddajo: `npm run lint`, `npm test`, `npm run build`, `git diff --check`; pregled diffa za
K3 (v spremenjenih datotekah ni novega `setInterval`, `setTimeout` ali `useState` za čas).

## Playwright MCP scenariji (izvedeni; rezultati v `tasks.md`)

Predpogoj: lokalno `npm run dev`, demo način brez produkcijske baze in ključev.
Orodja: `browser_navigate`, `browser_snapshot`, `browser_type`, `browser_wait_for`, `browser_click`,
`browser_resize`, `browser_close`. Brez nadomestnih skript, screenshotov ali dodatnih poročil.
Pri izvedbi sta bila uporabljena tudi `browser_find` za ciljne poizvedbe in `browser_evaluate`
za časovno meritev v enem klicu ter geometrijo DOM; to ni dodatni časovnik v aplikacijski kodi.
Uporabi izolirano sejo; snapshot omeji na `footer`, `aside` ali modalno okno, da ostane pregleden.

1. **Začetek in štetje (K1, K2):** `browser_navigate` na `http://localhost:5173`;
   `browser_wait_for` besedilo `ČAS`; `browser_snapshot` → zapiši T1; `browser_wait_for` time 2;
   `browser_snapshot` → T2. Zabeleži trenutka odčitkov: T2 − T1 ustreza dejanskemu razmiku ±1 s,
   vključno s trajanjem MCP klicev; ne predpostavljaj, da je razmik zaradi `wait` natanko 2 s.
2. **Modalno okno (ohranitev merjenja):** `browser_click` NAMIG; `browser_wait_for` time 2;
   zapri okno z `browser_click`; `browser_snapshot`. Pričakovano: čas je med odprtim oknom tekel naprej.
3. **Obnova (obstoječa semantika):** ugibaj `physics`, pred zmago ponovno `browser_navigate` na isti URL;
   `browser_snapshot`. Pričakovano: prikaz se začne iz shranjene vrednosti (ne nujno zadnje prikazane)
   in nato šteje. Ne zahtevaj ohranitve sekund, ki pred osvežitvijo niso bile shranjene.
   Ponovi `physics`: opozorilo o dvojniku brez povečanja poskusov (regresija Z5).
4. **Zmaga (K4):** za nespremenjeni demo DAN 2 (Gravity) z `browser_type` (submit) vnesi `gravity`;
   `browser_wait_for` `ČESTITKE`; `browser_snapshot` → primerjaj `ČAS` v vrstici in oknu;
   `browser_wait_for` time 3; `browser_snapshot`. Vrednosti sta enaki in nespremenjeni.
   Nato osveži že rešeno uganko: shranjeni čas stoji; zaradi obstoječe omrežne zakasnitve ni nujno
   enak času pred osvežitvijo. Pri drugem demo naboru najprej preveri ustrezno testno rešitev v lokalnih podatkih.
5. **Menjava uganke:** gost lahko v arhivu izbere le današnjo uganko; za drugo je potrebna prijava
   v lokalnem demo načinu. `browser_click` ARHIV → uganka; `browser_snapshot`. Pričakovano: prikaz
   preide na shranjeno vrednost izbrane uganke (ali `00:00` za novo). Če prijava ni na voljo, scenarij
   ostane nepreverjen.
6. **Prikaz:** z `browser_resize` preveri širini 1280 in 375 px; čas in obstoječi kontrolniki ostanejo berljivi.
7. `browser_close`; ustavi samo procese, zagnane za preizkus. Če MCP ustvari začasne snapshote/dnevnike,
   odstrani samo izpise tega preizkusa; ne dodajaj jih v repozitorij.

Scenarije ponovi v rezervnem statičnem načinu z ugasnjenim lokalnim backendom, kjer so uporabni.
Menjava različnih ugank prek arhiva se preveri v API demo načinu s predpripravljenim lokalnim igralcem.
Obstoječih zaščit ne izklapljaj; če preprečijo korak, ga označi kot nepreverjenega in sporoči oviro.

Nepreverljivo v teh scenarijih: vedenje v skritem zavihku (ostaja obstoječe, brez kompenzacije).

## Dejanska uporaba orodja

- Okolje: Claude Code CLI.
- Projektna skilla `minigame-gameplay` in `minigame-verify` sta bila uspešno naložena prek orodja Skill.
- Model: `claude-opus-5-5`, potrjen v dogodku `system/init` dejanske izvedbe CLI (brez ročne izbire modela).
- Pregled in dopolnitve: Codex; njegov natančni identifikator modela v tej seji ni izpostavljen.
- Implementacija, avtomatski testi, samodejni hook, varnostni preizkusi in MCP preverjanje so izvedeni.
  Dejanske meritve, ročni posegi in popravki agenta so zabeleženi v `tasks.md`.
