# [REDACTED] — Spletna igra z ugibanjem cenzuriranih besedil (MVP)

[![CI/CD](https://github.com/m-civic/minigame/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/m-civic/minigame/actions/workflows/ci-cd.yml?query=branch%3Amain)

**Nameščena aplikacija:** https://minigame-rirs.pages.dev

Spletna deduktivna igra z besedami, kjer igralci postopoma razkrivajo cenzuriran enciklopedični članek (Wikipedia) in z logičnim sklepanjem ugotavljajo naslov oziroma glavno temo članka.

Projekt je v celoti implementiran v skladu s specifikacijami v mapi [`docs/`](docs/) ter arhitekturnimi odločitvami ([`docs/adr/`](docs/adr/)).

---

## 🛠️ Uporabljene tehnologije

| Področje | Tehnologija |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite |
| **Oblikovanje** | Tailwind CSS v4 (3 barvne teme: Temna, Svetla, Visokokontrastna) |
| **Backend API** | Node.js, Express, TypeScript |
| **Podatkovna baza** | PostgreSQL (Supabase) + varen lokalni hibridni način |
| **Dostop do baze (ORM)** | Prisma ORM (`prisma/schema.prisma`) |
| **Avtentikacija in avtorizacija** | Supabase Auth (JWT) + RBAC (`PLAYER`, `EDITOR`, `ADMIN`) |
| **Varnost** | Helmet, CORS, Express Rate Limit, Anti-Cheat strežniško maskiranje, SSRF zaščita |

---

## 🔒 Varnostna zasnova (Security-First)

Ker je repozitorij javen, je aplikacija zasnovana z najvišjo stopnjo varnosti:
1. **Strežniško preverjanje ugibanj in Anti-Cheat maskiranje ([ADR 0003](docs/adr/0003-streznisko-preverjanje-ugibanj.md)):** Strežnik odjemalcu ob nalaganju igre nikoli ne pošlje surovega besedila skritih žetonov ali naslova članka. Neodkrite besede so maskirane z bloki `█`, polni naslov in povezava do Wikipedije pa se razkrijeta šele, ko strežnik potrdi zmago.
2. **Strogo ločevanje skrivnih ključev:** Strežniški ključi (`SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `DIRECT_URL`) se uporabljajo izključno v zalednem strežniku (`backend/`) in niso nikoli izpostavljeni brskalniku (`VITE_*`). Datoteka `.env` je zaščitena v `.gitignore`.
3. **Zaščita API končnih točk:** Uporabljeni so varnostni vmesniki `helmet`, `cors` in `express-rate-limit` za zaščito pred zlorabami in brute-force napadi.
4. **SSRF zaščita pri uvozu iz Wikipedije:** Uredniški uvoznik (`backend/src/utils/wiki-importer.ts`) dovoljuje izključno varne `https://*.wikipedia.org/wiki/...` naslove.

---

## 📁 Struktura repozitorija

```text
├── backend/                  # Zaledni strežnik (Express API + TypeScript)
│   └── src/
│       ├── lib/              # Prisma odjemalec, Supabase Admin in hibridna shramba
│       ├── middleware/       # JWT avtentikacija, RBAC in varnostni vmesniki (Helmet/RateLimit)
│       ├── routes/           # API poti (auth, game, stats, leaderboard, admin)
│       └── utils/            # Strežniški Porter Stemmer, maskiranje ugank, Wikipedia uvoz
├── prisma/                   # Podatkovni model (8 tabel + 5 PostgreSQL ENUM tipov) in seed skripta
├── public/puzzles/           # Predpripravljene dnevne in arhivske uganke
├── scripts/                  # Vitest testi (funkcijski, API, statični React) ter skripte za gradnjo in deploy
├── src/                      # Uporabniški vmesnik (React + TypeScript + Tailwind CSS)
│   ├── components/           # Glava, dokument, vnosna vrstica, stranska vrstica, modalna okna
│   ├── context/              # AuthContext (prijava, registracija, vloge)
│   ├── hooks/                # Stanje igre (useGame), teme (useTheme), modalna okna (useModals)
│   └── utils/                # Zvočni učinki (Web Audio API), pravila namigov, deljenje rezultatov
└── docs/                     # Projektna dokumentacija in žični modeli
    ├── wireframes/           # Žični modeli (WF-01 do WF-04)
    └── adr/                  # Arhitekturne odločitve (ADR 0001 do ADR 0006)
```

---

## 🚀 Navodila za lokalni zagon

Aplikacija podpira **dva načina delovanja**:
1. **Takojšnji lokalni zagon (Gostujoči in Demo način)** — deluje takoj po namestitvi brez nastavljanja zunanjih ključev ali baze.
2. **Polni produkcijski način s Supabase PostgreSQL in Supabase Auth** — uporabi oblak Supabase, ko izpolnite datoteko `.env`.

### 1. korak: Namestitev odvisnosti

```bash
npm install
```

### 2. korak (Možnost A): Takojšnji zagon brez konfiguracije `.env`

Za takojšnji preizkus delovanja za **gostujočega uporabnika** ter **vse tri vloge (Igralec, Urednik, Administrator)**:

```bash
npm run dev
```

Ukaz hkrati zažene:
* **Backend API strežnik** na `http://localhost:3001`
* **Frontend Vite strežnik** na `http://localhost:5173` (s samodejnim posredovanjem `/api` klicev na `localhost:3001`)

Odprite brskalnik na **`http://localhost:5173`**.

#### 🔑 Predpripravljeni demonstracijski računi (v oknu »Prijava«):
V modalnem oknu za prijavo lahko z enim klikom izberete enega izmed predpripravljenih računov (geslo za vse je `geslo123`):

| Vloga | E-pošta | Geslo | Dostopne funkcionalnosti |
| :--- | :--- | :--- | :--- |
| **Igralec (`PLAYER`)** | `igralec@redacted.si` | `geslo123` | Igranje dnevne uganke in arhiva, sinhronizacija seje, osebna statistika, značke, lestvica |
| **Urednik (`EDITOR`)** | `urednik@redacted.si` | `geslo123` | Vse pravice igralca + **Uredniška konzola** (uvoz članka iz Wikipedije, predogled cenzure, koledar objav) |
| **Administrator (`ADMIN`)** | `admin@redacted.si` | `geslo123` | Vse pravice urednika + **Upravljanje vlog uporabnikov** (dodeljevanje vlog in zaščita pred samo-odvzemom) |

---

### 2. korak (Možnost B): Povezava s Supabase PostgreSQL in Prisma ORM

Če želite aplikacijo povezati s svojo Supabase PostgreSQL bazo:

1. Kopirajte predlogo okoljskih spremenljivk:
   ```bash
   cp .env.example .env
   ```
2. V datoteko `.env` vnesite podatke iz nadzorne plošče vašega Supabase projekta (`Project Settings -> Database` in `Project Settings -> API`):
   * `DATABASE_URL` in `DIRECT_URL`
   * `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   * `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
3. Ustvarite tabele in PostgreSQL `ENUM` tipe ter napolnite začetne podatke:
   ```bash
   npx prisma generate
   npm run db:push
   npm run db:seed
   ```
4. Zaženite aplikacijo:
   ```bash
   npm run dev
   ```

---

## 🧪 Preverjanje pogojev sprejemljivosti, grajenje in lintanje

Uporabniške zgodbe `US-01` do `US-16` so opisane v [docs/05-uporabniske-zgodbe.md](docs/05-uporabniske-zgodbe.md). Vitest vključuje funkcijske, API in statične React teste (tudi strežniško maskiranje po `ADR 0003` in varnostne mehanizme); ne izvaja brskalnika in ne preverja vseh sprejemnih kriterijev. Brskalniške poti preverjamo ločeno s Playwright MCP (glej [Agentno programiranje](#agentno-programiranje)):

```bash
# Vitest: funkcijski, API in statični React testi
npm test

# Preverjanje kakovosti kode (Oxlint)
npm run lint

# Preverjanje tipov (TypeScript) in produkcijska gradnja (Vite)
npm run build
```

---

## ⚙️ CI/CD cevovod

Workflow [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) se sproži ob vsakem pull requestu in pushu na vejo `main`:

1. **lint** — preveri slog in kakovost kode frontenda in backenda z Oxlint; ob napaki job pade.
2. **build** — z npm cache zgradi frontend in backend ter backend Docker sliko; rezultate shrani kot artefakte.
3. **test** — zažene teste frontenda in backenda; poročilo o pokritosti kode shrani kot artefakt.
4. **deploy** — samo ob pushu na `main` in po uspešnih jobih lint, build in test: v okolju `production` namesti artefakte iz joba build (frontend na Cloudflare Pages, backend na Render prek GHCR).

Ob PR v `main` se dodatno izvajajo:

- **e2e** — natanko pet scenarijev Playwright/Chromium: ugibanje in obnova seje, filtriranje zgodovine, trije namigi, zmaga/čas/deljenje ter registracija/prijava/arhiv. Uporablja sveža lokalna strežnika brez `.env`, baze in Supabase; statični fallback je blokiran. `e2e-results` vsebuje poročilo, `e2e-failure-videos` pa videe neuspelih testov, če se je brskalnik zagnal. Artefakti se hranijo 14 dni.
- **megalinter** — ESLint za TypeScript/TSX in JavaScript, kompleksnost največ 25, JSCPD s pragom 5 % ter Semgrep in Trivy. Kakovost se preverja na spremenjenih datotekah (JSCPD dobi generiran seznam izključitev); nameščena, generirana koda in gradnje so izključene. Varnostni pregledi zajamejo celoten repozitorij in oba lockfila, vključno z razvojnimi odvisnostmi; skupni korenski lockfile vsebuje frontend in backend. Trivy ustavi CI pri HIGH/CRITICAL, tudi pri že obstoječih ranljivostih. Semgrep vključuje JavaScript, TypeScript, React, Node.js in tri ciljna preverjanja bližnjic: prazen catch, nedokončana implementacija in preskočeni/izolirani testi.
- **agent-scan** — le ob relevantnih spremembah: dejanski `.mcp.json`, `.claude/settings.json`, hooki, skilli, `AGENTS.md`, `CLAUDE.md`, koda MCP in skripte/pravila tega pregleda. `scripts/scan-agent.mjs` iz Gitovega seznama izbere konkretne konfiguracijske datoteke in mape skillov v repozitoriju; prepozna tudi morebitne dodane `.github/mcp.json` in projektne skille. Cisco Skill Scanner statično pregleda pakete skillov, Semgrep pa konfiguracije in kodo MCP. Ne zaganja MCP strežnikov, ne uporablja zunanjega AI-modela ali skrivnosti. To je statični pregled; ne potrjuje vedenja živih orodij. Brez relevantnih sprememb se skenerja ne zaženeta, opravilo pa uspe.

Vsaka napaka pregleda vrne neuspešno opravilo. Ločeni [PR check results](.github/workflows/pr-results.yml) ob zaključku CI prek `workflow_run` komentira rezultate in povezave do artefaktov tudi ob padcu. Bere samo metapodatke GitHub API, brez izvajanja kode ali prenosa artefaktov PR, zato podpira tudi PR iz fork repozitorijev. Workflow mora biti najprej prisoten na privzeti veji; njegov prvi PR komentar še ne more nastati pred tem.

Varen vrstni red integracije: najprej ločeno preglejte in vključite samo `pr-results.yml` v `main` ob ohranjenih obstoječih required checks. Nato posodobite PR naloge 8 na ta `main` in ponovno zaženite njegov CI; zaključek novega izvajanja sproži že nameščeni reporter. Po preverjenem komentarju, artefaktih in zaključku `agent-scan` pri PR brez relevantnih sprememb dodajte nova required preverjanja. Reporterja ne dodajajte med required checks: je ločen `workflow_run` in ne preverjanje glave PR. Združitve v `main` sprožijo obstoječi push CI/CD, zato jih uskladite z dovoljenim produkcijskim postopkom.

Izbira alternativnega pregleda agenta pokriva tri zahtevane skupine: Cisco preverja vse dejanske pakete `SKILL.md` (statična pravila za nevarna navodila in vsebino, blokiranje od MEDIUM naprej); Semgrep preverja `.mcp.json`, nastavitve in hooke agenta (neomejena dovoljenja, zaganjanje lupine, nepripete pakete, zakrito besedilo in očitno razveljavljanje sistemskih navodil) ter izvorno kodo MCP s pravili za Node.js/TypeScript. To je pregled konfiguracij in izvorne kode, brez zagona orodij ali presoje živih MCP odgovorov. Besedilo naloge dopušča primerljivo orodje; sprejetja te alternative pri profesorju ni mogoče potrditi iz repozitorija.

Vite je omejen na varne popravke veje `~8.3.7`. Prisma ostane na veji 6; ker `@prisma/config@6.19.3` pripenja ranljivi tranzitivni različici, sta samo zanj nastavljena override `deepmerge-ts@8.0.3` in `effect@3.22.1`. Prisma tukaj uporablja združevanje konfiguracijskih objektov, ne spremenjenega združevanja vrednosti `Map` v deepmerge 8. Testi `scripts/dependency-compatibility.test.ts` preverjajo dejansko nalaganje ugnezdene konfiguracije in ohranitev zavrnitve neveljavne konfiguracije; generiranje odjemalca in gradnja dodatno preverita uporabo Prisma CLI. Override ni izključitev varnostnega pregleda.

Za lokalni E2E zagon (prosta vrata 3001 in 5173):

```sh
npm ci
npm run db:generate
npx --no-install playwright install --with-deps --no-shell chromium
npm run test:e2e
```

Na GitHubu omogočite Actions in uporabljene zunanje actions. V zaščito veje `main` dodajte nova required status checks **e2e**, **megalinter**, **agent-scan** in ohranite **lint**, **build**, **test**; imena izberite po prvem izvajanju. Prepoved združevanja začne veljati šele s to nastavitvijo. Za poročanje mora biti dovoljen `pull-requests: write` za workflow `PR check results`; PR opravila ohranijo `contents: read`. Nova preverjanja ne potrebujejo dodatnih secrets (`SNYK_TOKEN` ni uporabljen); obstoječi deploy secrets ostanejo isti.

Dostop do GitHub Agentic Workflows prek Education ni potrjen. Nadomestni skill [minigame-compliance](.claude/skills/minigame-compliance/SKILL.md) pregleduje združen PR glede na specifikacije in ADR-je ter vrne mesta, zahteve, odstopanja in predloge popravkov. Zaženite ga po združitvi s številko PR; ustvarjanje issue zahteva ločeno dovoljenje. Samodejni pregled po merge zato ni nastavljen.

---

## Agentno programiranje

Repozitorij je pripravljen za delo s Claude Code ob upoštevanju projektnih navodil in zaščit.

**Predpogoji:** nameščen in prijavljen Claude Code, Google Chrome (za Playwright MCP) ter Node.js 24 za skladnost s CI.

Iz korena projekta:

```bash
npm ci
npm run dev
```

V drugem terminalu, prav tako iz korena projekta, zaženite `claude` in se po potrebi prijavite z `/login`.

### Navodila in skilli

[`AGENTS.md`](AGENTS.md) določa obseg dela, strukturo projekta, ukaze, obvezna preverjanja in spremembe, ki zahtevajo izrecno potrditev. Enovrstični [`CLAUDE.md`](CLAUDE.md) vsebuje le `@AGENTS.md`, zato Claude Code naloži ista navodila.

| Skill | Namen | Ukaz |
| :--- | :--- | :--- |
| [`minigame-gameplay`](.claude/skills/minigame-gameplay/SKILL.md) | Dodajanje ali sprememba igralnih funkcionalnosti po potrjeni uporabniški zgodbi z obstoječim stanjem in komponentami | `/minigame-gameplay` |
| [`minigame-verify`](.claude/skills/minigame-verify/SKILL.md) | Pisanje in izvajanje testov, preverjanje z Vitest in Oxlint ter lokalni brskalniški preizkus s Playwright MCP | `/minigame-verify` |

### Hooki in zaščite (`.claude/settings.json`)

* **PostToolUse:** po `Edit`/`Write`/`MultiEdit` z Oxlint preveri posamezno urejeno JS/TS datoteko in agentu vrne rezultat; ne nadomesti `npm run lint` in `npm test`.
* **PreToolUse:** dovoli le točne Bash ukaze s seznama `permissions.allow`, izvedene iz korena repozitorija; druge zavrne.
* **Read/Edit deny:** varuje `.env*` in ključe (`.pem`, `.key`, `.p12`, `.pfx`, `id_rsa*`, `id_ed25519*`, `.ssh`, `.aws`). Zaščitene so tudi nastavitve in hooki, PowerShell je onemogočen.

To so omejitve orodja Claude Code, ne OS peskovnik: dovoljeni npm ukazi in hooki izvajajo kodo repozitorija.

### Playwright MCP

Korenska [`.mcp.json`](.mcp.json) določa uradni strežnik `@playwright/mcp@0.0.86`, ki ga Claude Code iz konfiguracije zažene kot stdio proces prek `npx`, z brskalnikom Chrome v načinu headless in isolated. Konfiguracija ne vsebuje tokenov ali gesel in aplikaciji ne dodaja odvisnosti.

1. Ob zagonu `claude` odobrite projektni strežnik `playwright`.
2. Povezavo preverite z `/mcp` ali v terminalu z `claude mcp get playwright`.
3. Ob zagnanem `npm run dev` prek MCP orodij odprite `http://localhost:5173`.

### Primer: US-16

Prikaz porabljenega časa med igro: [spec.md](docs/specs/001-live-timer/spec.md), [plan.md](docs/specs/001-live-timer/plan.md), [tasks.md](docs/specs/001-live-timer/tasks.md).

---

## 📚 Projektna dokumentacija

1. [01 - Zasnova rešitve](docs/01-zasnova-resitve.md)
2. [02 - Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
3. [03 - Podatkovni model](docs/03-podatkovni-model.md)
4. [04 - Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
5. [05 - Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
6. [06 - Žični modeli](docs/06-wireframes.md)

### Arhitekturne odločitve (ADR)
* [Predloga MADR](docs/adr/adr-template.md)
* [ADR 0001: Izbira Supabase za bazo in avtentikacijo](docs/adr/0001-izbira-supabase-za-bazo-in-avtentikacijo.md)
* [ADR 0002: Uporaba Prisma ORM za dostop do baze](docs/adr/0002-uporaba-prisma-orm.md)
* [ADR 0003: Preverjanje ugibanj na strežniku](docs/adr/0003-streznisko-preverjanje-ugibanj.md)
* [ADR 0004: Uporaba TypeScript na celotnem skladu](docs/adr/0004-uporaba-typescript-na-celotnem-skladu.md)
* [ADR 0005: Izbira Tailwind CSS za uporabniški vmesnik](docs/adr/0005-izbira-tailwind-css-za-uporabniski-vmesnik.md)
* [ADR 0006: Uporaba PostgreSQL ENUM tipov](docs/adr/0006-uporaba-postgresql-enum-tipov.md)
