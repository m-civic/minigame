---
name: minigame-verify
description: Uporabi pri pisanju ali izvajanju testov in preverjanju sprejemnih kriterijev sprememb v minigame. Vodi projektna preverjanja z Vitest in Oxlint ter lokalni brskalniški preizkus s Playwright MCP, ko je na voljo.
---

# Preverjanje spremembe

Poti so relativne glede na koren repozitorija. `AGENTS.md` je vir ukazov in omejitev.

## 1. Poveži kriterije s preverjanji

- Preberi potrjene sprejemne kriterije in diff. Za vsak kriterij izberi preverjanje
  opaznega rezultata: funkcijski test, API test, statični izris ali brskalniški korak.
- Testiraj spremenjeno vedenje in pomembne robne primere. Ne dodajaj testov,
  ki preverjajo le besedilo implementacije ali podvajajo nepovezane obstoječe teste.

## 2. Uporabi obstoječo testno zasnovo

- `vitest.config.ts` vključuje `scripts/*.test.{ts,tsx}` in uporablja okolje `node`.
  Razširi ustrezno obstoječo datoteko ali uporabi isti vzorec imena za nov test.
- `scripts/frontend.test.tsx`: vzorci `test`, `describe`, `expect`, `vi`, testi čistih
  funkcij ter `renderToStaticMarkup` iz `react-dom/server` za React prikaz.
  Statični izris ne preveri učinkov, intervalov ali interakcij po izrisu.
- `scripts/backend.test.ts`: logika ugibanja, maskiranje, namigi in klic
  `runAcceptanceTests` iz `scripts/test-acceptance-criteria.ts`.
- `scripts/security.test.ts`: lokalni Express strežnik prek `createApp()`,
  `listen(0, '127.0.0.1')`, HTTP preverjanja in zapiranje strežnika po testih.
- `scripts/deploy.test.ts` preverja deploy z nadomeščenimi zunanjimi klici;
  izvajanje testov ni dovoljenje za dejanski deploy.
- Ohrani testno izolacijo od zunanje baze in računov, ki jo nastavi Vitest.
  Zunanje storitve nadomesti; lokalne API klice preveri na dejanskem testnem strežniku.
  Po testu obnovi uporabljene mocks, okolje, časovnike in spremenjeno skupno stanje.
- Za časovno logiko po potrebi uporabi Vitest lažne časovnike; za dejanski življenjski
  cikel React hooka uporabi ustrezno preverjanje. Sam izris komponente ne potrdi teka časa.
  Ne dodajaj DOM testnega okolja ali knjižnice brez potrditve spremembe odvisnosti.
- Ločeni `mcp-server/` uporablja `node:test` in uradni MCP SDK klient prek stdio z lokalnim
  sintetičnim HTTP API-jem. Preveri argumente, odgovore, identiteto, lastništvo seje,
  maskiranje in varne napake; ne ustvarjaj pravih računov ali uporabljaj pravih poverilnic.

## 3. Izvedi projektna preverjanja

- Iz korena uporabi ciljni ukaz za frontend ali backend iz `AGENTS.md`, kadar je smiseln.
- Pred oddajo obvezno izvedi `npm run lint` in celotni `npm test`; ciljni test ju ne nadomesti.
- Gradnjo in pokritost izvajaj skladno z `AGENTS.md` ter obsegom spremembe.
  Ob napaki loči napako vedenja od omejitve okolja, npr. `listen EPERM`.
  Ne spreminjaj konfiguracije ali testov zgolj zato, da bi obšel omejitev okolja.
- Pri MCP spremembah izvedi tudi ločene lint, test in build ukaze iz `AGENTS.md`.
  SDK integracijski testi niso dokaz demonstracije skozi Claude Code: vsaj dva dejanska
  klica orodij in branje resource preveri posebej, ko uporabnica dovoli račun in demonstracijo.
  Rezultate in omejitve navedi v `mcp-server/README.md`, brez dodatnih poročilnih datotek.

## 4. Preveri v brskalniku, ko je Playwright MCP na voljo

- Najprej preveri razpoložljivost MCP orodij. Če Playwright MCP ni konfiguriran ali
  povezava ne deluje, označi brskalniško preverjanje kot neizvedeno; ne konfiguriraj ga sam.
- Pred prvim brskalniškim klicem preveri, da aktivni Playwright MCP začasne DOM izpise in
  dnevnike zapisuje v absolutno mapo za sejo zunaj repozitorija, npr.
  `/private/tmp/minigame-playwright-<seja>/`. Za samodejna imena preveri `--output-dir`;
  izrecni `filename` naj bo absolutna pot v isti zunanji mapi, saj zanj `--output-dir` ne velja.
  Če zunanja izhodna mapa ni zagotovljena, navedi oviro pred ustvarjanjem izpisov;
  konfiguracij in zaščit ne spreminjaj sam ter izpisov ne dodajaj v Git.
- Zaženi lokalno aplikacijo z ukazom iz `AGENTS.md` in odpri `http://localhost:5173`.
  Preveri, da igralni potek uporablja lokalni backend, če kriterij zadeva API način.
- V izolirani brskalniški seji uporabi drevo dostopnosti oziroma DOM za izbiro elementov.
  Izvedi akcije iz kriterijev in preveri vidne rezultate; ne dodajaj screenshotov.
- Pri sprotnem času primerjaj vrednosti pred in po časovnem razmiku ter po zmagi;
  ne sklepaj o delovanju časovnika iz ene same prikazane vrednosti.
- Preveri povezane regresije, npr. števce, ugibanje in povzetek zmage, če jih poseg zadeva.
  Zabeleži relevantne napake konzole ali omrežja in ustavi procese, ki si jih sam zagnal.
- Pri spremembah kontrolnikov s števci preveri prelivanje tudi z dvomestnimi vrednostmi
  (vsaj 10 v vsakem zadevnem števcu). Pri 375 px odpri mobilno stransko vrstico, pri
  1280 px upoštevaj dejansko širino stranske vrstice. Z DOM meritvami primerjaj
  `scrollWidth` in `clientWidth` ter robove kontrolnikov; preveri prekrivanje, odrezano
  besedilo in dostopnost gumbov. Uporabi dejanske vnose ali odobrene testne podatke;
  ne spreminjaj aplikacije samo za preizkus in ne dodajaj screenshotov.

## 5. Poročaj

- Navedi izvedene ukaze in rezultate ter za vsak kriterij potrjeno ali nepreverjeno stanje.
  Loči avtomatske teste od brskalniškega preverjanja in navedi morebitne ovire.
- Opravi končni pregled diffa po `AGENTS.md`; ne ustvarjaj dodatnih poročilnih datotek,
  če jih uporabnik ali zahteve naloge ne zahtevajo.
