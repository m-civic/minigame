# minigame MCP strežnik

Lokalni stdio [MCP](https://modelcontextprotocol.io) strežnik, prek katerega lahko Claude Code igra dnevno uganko.
Uporablja obstoječi HTTP API backenda (`backend/src`). Igralnega pogona ne kopira, zato preverjanje ugibanj
in maskiranje skritih besed ostaneta na strežniku (ADR 0003).

- Uradni SDK `@modelcontextprotocol/sdk` 1.32.2, `zod` 4.6.7, TypeScript 6.0.3; različice so fiksirane v `package-lock.json`.
- Transport je stdio. `stdout` je namenjen samo protokolu, diagnostika gre na `stderr` in ne vsebuje žetonov ali gesel.
- Paket je samostojen (`mcp-server/package.json`) in ne spreminja korenskih odvisnosti. Za lint uporablja korenski Oxlint.

## Namestitev in gradnja

Iz korena repozitorija (Node.js 24 ali novejši):

```sh
npm ci                                # korenske odvisnosti (backend, Oxlint)
npm --prefix mcp-server ci            # odvisnosti MCP paketa iz lockfile
npm --prefix mcp-server run build     # prevede src/ v dist/
npm --prefix mcp-server run lint
npm --prefix mcp-server test          # gradnja, preverjanje tipov testov, integracijski testi
```

## Zagon lokalnega backenda (izoliran)

MCP sme klicati samo lokalni API (`localhost`, `127.0.0.1` ali `[::1]`). Backend zaženi brez nalaganja `.env`
in brez povezave na bazo ali Supabase. Tako teče v lokalnem pomnilniškem načinu (`safe-local-hybrid`):

```sh
env -i PATH="$PATH" HOME="$HOME" NODE_ENV=development PORT=3001 \
  DOTENV_CONFIG_PATH=/dev/null DATABASE_URL= DIRECT_URL= \
  SUPABASE_URL= SUPABASE_ANON_KEY= SUPABASE_SERVICE_ROLE_KEY= \
  node_modules/.bin/tsx backend/src/index.ts
```

`curl -s http://127.0.0.1:3001/api/health` mora vrniti `"databaseMode":"safe-local-hybrid"`.

## Avtentikacija in okoljske spremenljivke

Poverilnice se berejo samo iz okolja procesa. V repozitorij, `.mcp.json` ali pozive se ne zapisujejo.

| Spremenljivka | Obvezna | Pomen |
| --- | --- | --- |
| `MINIGAME_EMAIL` | da | E-poštni naslov računa z vlogo `PLAYER` |
| `MINIGAME_PASSWORD` | da | Geslo tega računa (najmanj 6 znakov) |
| `MINIGAME_API_URL` | ne | Lokalni API, privzeto `http://127.0.0.1:3001`, brez poti, poizvedbe ali poverilnic |
| `MINIGAME_HTTP_TIMEOUT_MS` | ne | Časovna omejitev zahtevka, 500–60000 ms, privzeto 5000 |

Če okolje ni veljavno, se strežnik ne zažene. Na `stderr` izpiše samo imena napačnih spremenljivk, ne njihovih vrednosti.

Začasni račun PLAYER ustvariš z naključnimi poverilnicami, ki ostanejo samo v trenutni lupini.
Geslo se v zahtevek prenese iz okolja, zato se ne pojavi v argumentih procesa:

```sh
export MINIGAME_EMAIL="mcp-demo-$(openssl rand -hex 4)@example.test"
export MINIGAME_PASSWORD="$(openssl rand -base64 18)"
node -e "fetch('http://127.0.0.1:3001/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({email:process.env.MINIGAME_EMAIL,username:process.env.MINIGAME_EMAIL.split('@')[0].replace(/-/g,'_'),
  password:process.env.MINIGAME_PASSWORD})}).then(async r=>console.log(r.status,(await r.json()).user?.role))"
```

Pričakovan izpis je `201 PLAYER`.

### Varnostna pravila

- Ob prvem klicu orodja se strežnik prijavi prek `POST /api/auth/login`. Žeton hrani samo v pomnilniku.
- Pred **vsako** igralno akcijo preveri `GET /api/auth/me`. Uporabnik mora imeti vlogo `PLAYER` in e-pošto,
  enako `MINIGAME_EMAIL`, njegov ID pa se med sejo ne sme spremeniti. Če preverjanje ne uspe, strežnik
  zavrne operacijo in pozabi žeton. Ker backend na `/api/game/*` brez veljavnega žetona tiho nadaljuje kot
  gost, MCP takega klica nikoli ne pošlje.
- `submit_guess` sprejme samo `sessionId`, ki ga je v istem procesu za istega igralca vrnil
  `open_daily_game`. Strežnik dodatno preveri, da je API ugibanje zapisal v to sejo in to uganko.
- Odgovori API-ja se preverijo z Zod shemami. Pred zmago strežnik zavrne vsak odgovor z nemaskirano
  neodkrito besedo, razkritim naslovom, URL-jem ali ciljnimi besedami. Takega odgovora ne posreduje.
- Preusmeritve HTTP so zavrnjene (`redirect: 'error'`), zato žeton ne more oditi na drug izvor.
- Napake vrnejo kratko sporočilo z `isError: true`. Nepričakovane napake se ne razkrijejo podrobno.

## Orodja

| Orodje | Argumenti | Rezultat |
| --- | --- | --- |
| `get_player_stats` | brez | Statistika igralca (`/api/stats/me`) in odklenjeni dosežki |
| `open_daily_game` | brez | Odpre ali nadaljuje današnjo uganko: maskiran naslov, izsek članka (do 1200 znakov), stanje seje in `sessionId` |
| `submit_guess` | `sessionId` (UUID), `word` (1–40 črk a–z) | Zadetki, nove razkrite besede, `alreadyGuessed`, zmaga in rešitev (samo po zmagi) ter stanje seje |

Argumenti se preverjajo strogo, zato strežnik zavrne tudi neznana polja.

## Resource `minigame://health`

Prebere `GET /api/health` brez prijave in vrne JSON z naslednjimi polji:

- `reachable`, `apiBaseUrl`, `checkedAt`: ali je API dosegljiv, kje teče in kdaj je bil preverjen.
- `api`: dejanski odgovor (`status`, `service`, `antiCheatMasking`, `databaseMode`).
- `context`: kratka razlaga pomena teh polj. `safe-local-hybrid` pomeni, da se računi ob ponovnem zagonu izgubijo.
  `antiCheatMasking` pove, ali backend maskira besede. Razlaga pove tudi, da igralna orodja preverjajo identiteto.

Če API ni dosegljiv, vrne `reachable: false` in varno sporočilo o napaki.

## Uporaba v Claude Code

Strežnik je v korenskem `.mcp.json` registriran kot `minigame`, poleg obstoječega Playwright MCP. Poverilnice
dobi z razširitvijo `${MINIGAME_EMAIL}` in `${MINIGAME_PASSWORD}` iz okolja, v katerem zaženeš Claude Code:

```sh
npm --prefix mcp-server run build
claude            # v isti lupini, kjer sta izvožena MINIGAME_EMAIL in MINIGAME_PASSWORD
```

Primer poziva: *»Preberi minigame://health, odpri dnevno uganko, ugibaj besedi force in mass ter pokaži mojo statistiko.«*
Claude Code ob prvi uporabi projektnega MCP strežnika in posameznih orodij zahteva potrditev.

## Preverjanje in rezultati

**Avtomatski testi** (`test/mcp.test.ts`, `node:test`). Uradni SDK klient (`Client` + `StdioClientTransport`)
zažene prevedeni `dist/index.js` in se poveže na sintetičen lokalni HTTP API (`test/fake-api.ts`).
Pravi računi in poverilnice se ne uporabljajo. 11 testov preveri:

- seznam orodij in resource;
- health ob dosegljivem in nedosegljivem API-ju;
- celoten potek igre: zadetek, ponovljena beseda brez povečanja števca, zmaga z rešitvijo in statistika;
- da je pred vsako akcijo klican `/api/auth/me`;
- napačno geslo, neveljaven žeton, vlogo, ki ni PLAYER, in neujemajočo identiteto: v teh primerih ni nobenega gostujočega klica;
- lastništvo seje in neveljavne argumente;
- zavrnitev odgovora iz druge seje;
- zavrnitev nemaskiranih odgovorov;
- neveljavno okolje brez izpisa vrednosti.

**Demonstracija prek Claude Code** (9. 12. 2026, Claude Code 2.1.337, model `claude-opus-5-5`, `claude -p` z `--mcp-config .mcp.json`):

- Backend je bil zagnan izolirano po zgornjem postopku (`safe-local-hybrid`).
- Začasni račun PLAYER je imel naključne poverilnice samo v okolju procesa.
- Klici: `minigame://health` (`reachable: true`), `open_daily_game` (uganka #2, 1777 besed, 986 skritih, naslov `███████`),
  `submit_guess` »force« (16 zadetkov), »mass« (9 zadetkov), ponovni »force« (`alreadyGuessed: true`, števec ostal 2),
  `get_player_stats` (vloga PLAYER, števci 0).
- Gesla ni bilo v nobenem izhodu, backend je bil po demonstraciji ustavljen.

## Omejitve

- **Neatomarno preverjanje identitete.** `/api/auth/me` in nato igralni klic sta dva ločena zahtevka.
  Če žeton postane neveljaven med njima, ima backend za ta klic uporabnika za gosta. Tveganje zmanjšujejo tri stvari:
  - Za tujo ali že lastniško sejo backend vrne 403.
  - MCP preveri, da je vrnjena seja ista kot odprta.
  - Naslednji klic znova preveri identiteto.

  Pri `open_daily_game` v tem oknu ostaja možnost, da API vrne novo gostujočo sejo. Popolna rešitev bi zahtevala
  obvezno avtentikacijo na `/api/game/*` v backendu, ki ni del te naloge.
- **Začasni lokalni račun.** V načinu `safe-local-hybrid` so računi, seje in žetoni samo v pomnilniku backenda.
  Ob ponovnem zagonu jih ni več. MCP takrat zavrne operacijo, naslednji klic pa se ponovno prijavi, če račun še obstaja.
- **Seje so vezane na proces MCP.** Po ponovnem zagonu MCP strežnika je treba pred `submit_guess` znova poklicati `open_daily_game`.
- **Statistika igralca** se v backendu posodobi šele ob zmagi (`finalizeSessionVictory`). Med nedokončano igro so števci zato 0, kot v demonstraciji.
- **CI ne preverja paketa.** Obstoječi CI (`.github/workflows/ci-cd.yml`) ne izvaja linta, testov ali gradnje paketa `mcp-server/`.
  Ukaze iz tega README je treba zagnati ročno.
- Strežnik je namenjen samo lokalni uporabi. Oddaljeni ali produkcijski API URL-ji so zavrnjeni.
