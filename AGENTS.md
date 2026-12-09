# Navodila za agente

## Obseg dela

- Izvajaj samo uporabnikovo potrjeno nalogo in ohrani obstoječe vedenje zunaj nje.
- Ne dodajaj nepovezanih funkcionalnosti, dokumentacije, screenshotov ali odvisnosti.
- Pred spremembami preveri vejo in delovno drevo; ne prepisuj uporabnikovih sprememb.
- Ne commitaj, pushaj, združuj v `main` ali izvajaj deploya brez izrecnega naročila.

## Dejanska struktura projekta

- `package.json` in `package-lock.json`: skupne odvisnosti in ukazi za oba dela.
- `src/`: frontend React + TypeScript; `main.tsx` in `App.tsx` sta vstopni točki.
- `src/components/`: komponente po področjih (document, input, sidebar, modals, header).
- `src/hooks/`: stanje in vedenje igre, čas, teme, zvok in navigacija med zadetki.
- `src/context/`, `src/lib/`, `src/types/`, `src/utils/`, `src/constants/`: podporna koda.
- `src/index.css`: slogi; Vite uporablja React in Tailwind CSS v4.
- `frontend/`: samo `.gitkeep`; dejanska frontend koda je v `src/`.
- `backend/src/index.ts`: Express aplikacija in lokalni zagon strežnika.
- `backend/src/routes/`, `middleware/`, `lib/`, `utils/`: API, zaščite, shramba in logika.
- `prisma/schema.prisma` in `prisma/seed.ts`: podatkovni model in začetni podatki.
- `public/puzzles/`: predpripravljene JSON uganke za rezervni statični način.
- `scripts/`: testi ter skripte za gradnjo ugank, backenda in deploy.
- `docs/`: specifikacije, uporabniške zgodbe, wireframes, ADR in predhodni pregled.
- `.github/workflows/ci-cd.yml`, `Dockerfile`: obstoječi CI/CD in produkcijska slika.
- `mcp-server/`: ločen TypeScript stdio MCP paket; `src/`, `test/` in lasten `README.md`.

## Namestitev in lokalni zagon

Ukaze izvajaj iz korena repozitorija, tudi za backend. CI uporablja Node.js 24.

| Namen | Ukaz |
| --- | --- |
| Ponovljiva namestitev iz lockfile (kot v CI) | `npm ci` |
| Namestitev, opisana v README | `npm install` |
| Frontend in backend skupaj | `npm run dev` |
| Samo frontend | `npm run dev:frontend` |
| Samo backend | `npm run dev:backend` |
| Lint frontenda, backenda in skript | `npm run lint` |
| Vsi registrirani Vitest testi | `npm test` |
| Frontend testi | `npm test -- scripts/frontend.test.tsx` |
| Backend in varnostni testi | `npm test -- scripts/backend.test.ts scripts/security.test.ts` |
| Testi s pokritostjo (kot v CI) | `npm run test:coverage` |
| Generiranje Prisma odjemalca | `npm run db:generate` |
| Preverjanje tipov in gradnja obeh delov | `npm run build` |
| Prva namestitev in lockfile MCP paketa | `npm --prefix mcp-server install` |
| Ponovljiva namestitev MCP paketa | `npm --prefix mcp-server ci` |
| Lint MCP kode in testov (korenski Oxlint) | `npm --prefix mcp-server run lint` |
| Integracijski MCP testi (predhodno gradijo paket) | `npm --prefix mcp-server test` |
| Samostojna gradnja MCP paketa | `npm --prefix mcp-server run build` |

Frontend posluša na `http://localhost:5173`, backend privzeto na `http://localhost:3001`.
Vite posreduje `/api` na backend. Lokalni demo način deluje brez zunanje baze in ključev.
Vitest konfiguracija izprazni povezovalne spremenljivke za PostgreSQL in Supabase.
Za lokalni preizkus ne priklapljaj produkcijske baze ali uporabljaj produkcijskih ključev.

## Specifikacije in arhitekturne odločitve

- Pred spremembo funkcionalnosti preberi ustrezno zgodbo in pogoje sprejemljivosti
  v `docs/05-uporabniske-zgodbe.md` ter povezani obseg v `docs/02-funkcionalnosti-in-obseg.md`.
- Pred posegom v arhitekturo, API, avtentikacijo, podatke ali prikaz preberi povezane
  odločitve v `docs/adr/` (ADR 0001–0006) in `docs/04-arhitektura-in-tehnoloski-sklad.md`.
- Pri ugibanju in razkrivanju besed posebej upoštevaj ADR 0003 o strežniškem preverjanju.
- Za podatkovni model glej tudi `docs/03-podatkovni-model.md`; za prikaz `docs/06-wireframes.md`.
- `docs/07-pregled-projekta.md` je predhodni pregled, ne dokaz trenutnega vedenja.
  Neskladja preveri v trenutni kodi in testih ter jih navedi, ne širi obsega samodejno.

## Obstoječe konvencije

- Frontend in backend uporabljata TypeScript in module `import`/`export`.
- React komponente in njihove datoteke uporabljajo PascalCase, npr. `StatsRibbon.tsx`.
- Hooks uporabljajo predpono `use`, npr. `useGame.ts`; funkcije in spremenljivke camelCase.
- Konstante v `src/constants/` uporabljajo tudi UPPER_SNAKE_CASE.
- Backend poti so v datotekah `*.routes.ts`; Vitest testi so v `scripts/*.test.ts`
  oziroma `scripts/*.test.tsx`.
- Frontend uporablja alias `@/` za `src/`; backend uporablja relativne uvoze.
- Ohrani obstoječi slog urejane datoteke; ne izvajaj splošnega preoblikovanja.
- Upoštevaj `.oxlintrc.json` in `tsconfig*.json`, vključno s pravili React hooks.
- Ponovno uporabi obstoječe komponente, tipe in CSS spremenljivke, kjer ustrezajo nalogi.

## Obvezno preverjanje pred oddajo sprememb

- Izvedi `npm run lint` in `npm test`; napak ne prikrivaj z izklapljanjem pravil ali testov.
- Pri spremembah TypeScript kode ali gradnje izvedi tudi `npm run build`.
- Pri MCP spremembah izvedi tudi ločene lint, test in build ukaze; korenski CI paketa ne vključuje.
- Za spremenjeni uporabniški potek preveri pogoje sprejemljivosti; Vitest ni celovit
  brskalniški preizkus. Navedi, kaj je bilo dejansko preverjeno in kaj ostaja nepreverjeno.
- Če preverjanja ni mogoče izvesti, navedi razlog; ne trdi, da je uspelo.
- Pred oddajo preglej `git diff --check`, diff in status ter odstrani nenamerne spremembe.

## Spremembe, ki zahtevajo izrecno potrditev uporabnika

- CI/CD: `.github/workflows/**` in nastavitve GitHub Actions.
- Deploy in produkcija: `scripts/deploy.mjs`, `scripts/build-backend.mjs`, `Dockerfile`,
  `.dockerignore`, `public/runtime-config.js` ter nastavitve Cloudflare, Render in GHCR.
- Zaščita veje `main`, pravila združevanja, GitHub okolje `production`, secrets in variables.
- Baza: `prisma/schema.prisma`, `prisma/seed.ts`, morebitne migracije (`prisma/migrations/**`)
  ter izvajanje `db:push`, `db:seed` ali drugih ukazov, ki spreminjajo bazo.
- Okoljske datoteke, vključno z `.env*`, produkcijski ključi in konfiguracija Supabase/Auth.
- Odvisnosti in skupna orodja: `package.json`, `package-lock.json`, `.oxlintrc.json`,
  `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts` in `mcp-server/package*.json`.
- Varnostni mehanizmi: preverjanje JWT in vlog, lastništvo sej, maskiranje skritih besed,
  omejevanje zahtevkov in druge zaščite v `backend/src/middleware/` ter povezanih poteh/utils.

Skrivnosti ne izpisuj v odgovore, dnevnike ali datoteke za oddajo.

## Senzorji in varnost Claude Code

- Projektna konfiguracija je `.claude/settings.json`; globalnih nastavitev ne spreminjaj.
- `PostToolUse` po `Edit`, `Write` ali `MultiEdit` sproži `.claude/hooks/lint-file.mjs`.
  Hook preveri samo spremenjeno JS/TS datoteko v `src/`, `backend/src/`, `scripts/`,
  `prisma/`, `.claude/hooks/`, `mcp-server/src/`, `mcp-server/test/` ali Vite/Vitest konfiguraciji z Oxlint.
  Ne popravlja kode; opozorila in napake vrne agentu. Urejanje je takrat že izvedeno.
  Markdown, JSON in CSS preskoči; sprememb prek Bash ali zunanjega urejevalnika ne zazna.
  Hook ne nadomesti obveznega celotnega linta in testov pred oddajo.
- `Read`/`Edit` deny pravila ščitijo `.env`, `.env.*` (tudi `.env.example`), ključe
  `.pem`, `.key`, `.p12`, `.pfx`, `id_rsa*`, `id_ed25519*` in mapi `.ssh`/`.aws`.
  `Edit` velja tudi za Write. Zaščitene so tudi nastavitve in skripte teh hookov.
- `PreToolUse` prek `.claude/hooks/check-command.mjs` dovoli nadaljnje preverjanje samo
  za točne Bash ukaze iz `permissions.allow`, izvedene iz korena tega repozitorija.
  Lint in testi so v tem seznamu, zato jih agent zažene sam. Druge ukaze zavrne,
  tudi `rm -rf`, `rm -fr`, ločene/dolge zastavice, absolutne poti in shell ovitke,
  vse oblike `git push` (tudi `-f`, `--force`, `--force-with-lease`, `+refspec`),
  interpreterje, cevovode in preusmeritve. PowerShell je onemogočen.
- Za običajno branje kode uporabi Read/Grep/Glob. Dodatni shell ukazi ali spremembe
  zaščit zahtevajo uporabnikov ročni pregled in spremembo konfiguracije.
- To so omejitve orodja, ne OS peskovnik: dovoljeni npm ukazi in hooki izvajajo
  repozitorijsko kodo. Njihova sprememba lahko spremeni učinek dovoljenega ukaza.
  Ne uporabljaj bypassPermissions ali hookov ne izklapljaj zaradi zavrnitve.

## Lokalni MCP strežnik

- Pred delom preberi `mcp-server/README.md`. Ne nalagaj `.env`; poverilnice poda uporabnica prek okolja.
- MCP uporablja samo lokalni API; pred igralnimi orodji preveri `/api/auth/me`, vlogo PLAYER in identiteto.
- Nikoli ne nadaljuj kot gost; sejo poveži s preverjenim uporabnikom in ohrani strežniško maskiranje.
- Pravi račun in demonstracijo izvedi samo po uporabničinem naročilu; testi uporabljajo sintetičen API.
- Lokalni backend mora imeti izključeno nalaganje `.env` ter prazne povezovalne spremenljivke baze/Supabase.
- Za stdio je `stdout` samo protokol; diagnostika je sanitizirana na `stderr`, brez tokenov in gesel.
