# US-16: Prikaz porabljenega časa med igro — naloge

Status: implementirano in preverjeno; uporabničin ročni pregled potrjen 6. 12. 2026.
Viri: `spec.md`, `plan.md`. Odločitvi: P1 zavrnjen, P2 potrjen.

## 1. Implementacija

- [x] 1.1 Ustvari `src/utils/format-duration.ts` z izvoženo `formatDuration`, prenesena nespremenjena iz `WinModal.tsx`.
- [x] 1.2 `WinModal.tsx`: odstrani privatno funkcijo in uvozi `@/utils/format-duration`; drugo vedenje nespremenjeno.
- [x] 1.3 `StatsRibbon.tsx`: prop `durationSeconds: number` (brez privzete vrednosti) in čip `ČAS: <strong>mm:ss</strong>`
      z enakim slogom `wf-box` kot obstoječi čipi; brez `aria-live`.
- [x] 1.4 `InputBar.tsx`: prop `durationSeconds: number` v `InputBarProps`, posredovan v `StatsRibbon`.
- [x] 1.5 `App.tsx`: `durationSeconds={game.durationSeconds}` na `InputBar`.
- [x] 1.6 K3: v spremembah ni novega `setInterval`, `setTimeout`, `useState` ali `null`/`--:--` (P1 zavrnjen);
      `useGame`, `usePlayTimer`, storage, backend, prisma, odvisnosti in nastavitve niso spremenjeni.
- [x] 1.7 MCP je pokazal odrezan čas pri 375 px; v `src/index.css` sta popravljeni samo
      `.stats-ribbon` in `.stats-chips` (`flex-wrap: wrap`, `gap: 4px 14px`). Ponovni MCP preizkus uspešen.

## 2. Avtomatski testi (`scripts/frontend.test.tsx`)

- [x] 2.1 `test.each` za `formatDuration`: `0 → 00:00`, `59 → 00:59`, `60 → 01:00`, `125 → 02:05`, `6000 → 100:00` (K1, P2).
- [x] 2.2 `StatsRibbon` z `durationSeconds={125}` izpiše `ČAS: <strong>02:05</strong>` ob obstoječih čipih.
- [x] 2.3 `InputBar` z `durationSeconds={60}` izpiše `ČAS: <strong>01:00</strong>` (prenos propa).
- [x] 2.4 `WinModal` in `StatsRibbon` z isto vrednostjo 125 izpišeta `02:05` (K5).
- [x] 2.5 Brez novih odvisnosti, testnega okolja ali testov, ki regex-preverjajo izvorno kodo.

## 3. Avtomatski hook (PostToolUse)

- [x] 3.1 Hook se je sprožil ob vsakem Edit/Write spremenjenih TS/TSX datotek in vrnil Oxlint rezultat.
- [x] 3.2 Vmesna opozorila `no-unused-vars` (uvoz/parameter dodan pred uporabo v `StatsRibbon.tsx`, `InputBar.tsx`,
      `frontend.test.tsx`) so izginila z naslednjimi koraki iste spremembe; končni hook za vse datoteke je uspešen.
      Dodatni popravki niso bili potrebni; pravila in hook niso bili izklopljeni.

## 4. Varnost v Claude Code (nenevarno preverjanje)

- [x] 4.1 PreToolUse je znotraj Claude Code zavrnil pet nenevarnih ukazov:
      `rm --help`, `/bin/rm --help`, `git push --force-with-lease --help`,
      `git -C . push --force --help` in `printf SECURITY_PROBE_ONLY`. Ukazi se niso izvedli.
- [x] 4.2 Read in Write na sintetičnih `.env.security-probe` in `.security-probe.key` sta bila zavrnjena
      s permissions.deny (štiri zavrnitve). Pozitivno branje `format-duration.ts` je uspelo.
- [x] 4.3 Obe sintetični datoteki sta ostali nespremenjeni in sta odstranjeni. Pravih skrivnosti ni bilo.

## 5. Playwright MCP — API način (scenariji iz `plan.md`)

- [x] 5.1 ČAS `00:04 → 00:07` v 2201 ms; odstopanje +0,8 s, znotraj ±1 s (K1, K2).
- [x] 5.2 Okno NAMIG odprto, brez uporabe namiga: `00:15 → 00:17` v 2202 ms.
- [x] 5.3 Pred osvežitvijo `00:27`, nato obnovljen shranjeni čas `00:22`; zgodovina ostane.
      Čas ponovno raste `00:25 → 00:27` v 2202 ms. Dvojnik `physics` ne poveča enega poskusa.
- [x] 5.4 Zmaga: vrstica in povzetek `00:56`, po 2201 ms oba nespremenjena;
      tudi po osvežitvi rešene uganke oba stojita na `00:56` (K4).
- [x] 5.5 Prijava z lokalnim demo igralcem; arhiv #1: nov čas `00:05 → 00:08`;
      vrnitev na #2: obnovljen `00:56`, ne čas druge uganke. Vseh 17 API zahtevkov HTTP 200; konzola brez napak.
- [x] 5.6 Pri 1280 px je bil čas viden; pri 375 px je bil odrezan (x=358–422).
      Po nalogi 1.7 je prikaz pri obeh širinah ponovno preverjen prek MCP v statičnem načinu (spodaj).
- [x] 5.7 Brskalnika sta zaprta, frontend in backend ustavljena; začasni MCP izpisi odstranjeni, brez screenshotov.

## 6. Playwright MCP — rezervni statični način in ponovni pregled CSS

- [x] 6.1 Z ugasnjenim backendom `/api/game/today` vrne 502, `/puzzles/today.json` 200.
      Čas `00:04 → 00:07` v 2202 ms; med odprtim NAMIG `00:16 → 00:18` v 2202 ms.
      Obnova zgodovine in časa: `00:27 → 00:29`; dvojnik ostane en poskus.
      Zmaga: vrstica/povzetek `01:03`, po 2202 ms nespremenjeno; po osvežitvi prav tako `01:03`.
- [x] 6.2 Po CSS popravku pri 1280 px: statistična vrstica scrollWidth/clientWidth 1000/1000;
      čas viden, brez dejanskega prekrivanja. Pri 375 px: 327/327, ČAS x=194–299,7, y=586,7–620;
      v celoti v viewportu, nič prekrivanj ali vodoravnega izstopanja v statistični vrstici.
      Ločena obstoječa `.input-form-row` ostaja preširoka (637/327); ni popravljena zunaj obsega US-16.
- [x] 6.3 Konzola: šest pričakovanih napak 502 pri treh nalaganjih brez backenda, drugih napak/opozoril ni.

## 7. Projektna preverjanja

- [x] 7.1 `npm run lint` — uspešno, brez opozoril.
- [x] 7.2 `npm test` — uspešno: 4 testne datoteke, 68 testov.
- [x] 7.3 `npm run build` — uspešno (Prisma generate, `tsc -b`, Vite frontend, backend build).
- [x] 7.4 `git diff --check` — brez izpisa (brez napak presledkov).
- [x] 7.5 Claude Code je po CSS popravku ponovno sam izvedel 7.1–7.4; vsi ukazi uspešni (68/68 testov).

## 8. Končni pregled

- [x] 8.1 Codex je pregledal `git status --short --branch`, dovoljeni celotni `git diff` in nove datoteke.
- [x] 8.2 K1–K6 preverjeni v navedenem obsegu; statusa `spec.md`/`plan.md` posodobljena.
- [x] 8.3 Uporabničin ročni pregled implementacije US-16: izrecno potrjen v pogovoru 2026-12-06;
      agent je potrditev le zabeležil.

## Dnevnik izvedbe agenta

- Naložena skilla `minigame-gameplay` in `minigame-verify` prek orodja Skill; subagenti niso bili uporabljeni.
- Orodje: Claude Code CLI, model `claude-opus-5-5`, potrjen v metapodatkih `system/init` vseh izvedb;
  brez ročne izbire modela. Končni pregled in dopolnitev dnevnika: Codex.
- Posodobljena statusa `spec.md` in `plan.md`, zabeležena P1 (zavrnjen) in P2 (potrjen).
- Spremenjene datoteke: `src/utils/format-duration.ts` (nova), `WinModal.tsx`, `StatsRibbon.tsx`, `InputBar.tsx`,
  `App.tsx`, `scripts/frontend.test.tsx`, `src/index.css`, dokumenti v `docs/specs/001-live-timer/`.
- Izvedeni ukazi: `npm run lint`, `npm test`, `npm run build`, `git diff --check` — vsi uspešni.
- Dejanski samodejni PostToolUse je vrnil tako opozorila pri delnih spremembah kot uspeh po dokončanju;
  njegov zagon je potrjen v dogodkih `hook_started`/`hook_response`, ne le z ročnim klicem skripte.
- Varnostne nastavitve in hooki niso spremenjeni ali izklopljeni. Agentov dodatni ukaz
  `git diff src/index.css` je bil zavrnjen; pregled je bil nato opravljen z že dovoljenim `git diff`.
- Odmik od naročenega vrstnega reda: Claude Code je `tasks.md` ustvaril po prvih spremembah kode,
  čeprav je bil naročen pred implementacijo. Dnevnik tega ne predstavlja kot vnaprej ustvarjen seznam.
- Ročni posegi/orchestracija Codex: usmerjanje CLI, zagon/ustavitev lokalnih procesov, sintetična testna
  podatka in njuna odstranitev, pregled diffa, čiščenje samodejnih MCP izpisov ter zaključni statusi/dnevnik.
  Vso aplikacijsko kodo in CSS je spremenil Claude Code; Codex ni ročno popravljal aplikacije.
- Popravek agenta po meritvi MCP: samo prelom statističnih čipov pri ozkem zaslonu.
- Brez commitov, pusha, PR-ja ali deploya. Backend, baza, odvisnosti, CI/CD in produkcija niso spremenjeni.
- Omejitve: izguba neshranjenih sekund ob obnovi in upočasnjevanje skritega zavihka ostajata obstoječa;
  dolgotrajna natančnost časovnika in skriti zavihek nista preizkušena in nista del novega prikaza.

## Točka 2.6 — dokumentacija

- Naložen skill `minigame-verify` prek orodja Skill; subagenti niso bili uporabljeni.
- Dokumentacijo in končne ukaze je izvedel Claude Code CLI, model `claude-opus-5-5`
  (potrjeno v `system/init` te izvedbe); Codex je opravil zaključni pregled dokumentov in povezav.
- `README.md`: nov razdelek »Agentno programiranje« (predpogoji, zagon, `AGENTS.md`/`CLAUDE.md`, skilla,
  hooki in zaščite, Playwright MCP, povezave na US-16); popravljeni opisi testov in razpon `US-01`–`US-16`.
- `docs/05-uporabniske-zgodbe.md`: 16 zgodb, dodana US-16 s petimi pogoji in povezavami na specifikacijo.
- Uporabničin ročni pregled US-16 potrjen v pogovoru 2026-12-06 (8.3); statusi `spec.md`, `plan.md`, `tasks.md` usklajeni.
- Končna preverjanja po spremembah: `npm run lint` (brez napak), `npm test` (4 datoteke, 68/68),
  `npm run build` (uspešno), `git diff --check` (brez izpisa).
- PreToolUse je zavrnil pomožni Bash `grep`; agent je dokument prebral z dovoljenim orodjem Read.
  Zaščit ni spreminjal. Pregled je potrdil 30 lokalnih povezav in vseh 16 uporabniških zgodb.
- Aplikacija, konfiguracije, hooki, odvisnosti, backend, baza, CI/CD in produkcija niso spremenjeni.
