# Navázání v nové relaci — PRM Revoltum

> **K čemu to je:** historie konverzace s Claudem se do nové relace nepřenáší.
> Tenhle soubor je předávka: co je hotové, kde jsme skončili, co je další na řadě
> a co se od Claudea čeká. **Aktualizuj se po každé větší dávce práce.**
>
> Poslední aktualizace: **9. 12. 2026**
>
> **Přečteno z deníku druhé strany do: R-018 (12. 10. 2026)** — deník REVCRM je `C:\Projekty\revcrm\docs\DENIK.md`, náš `docs/DENIK.md`. Na začátku relace přečti novější záznamy REVCRM a toto místo aktualizuj; záznam s AKCE vyřiď odpovědí v našem deníku.

---

## 00. Propojení PRMIS → CF SELATO (od 9. 12. 2026)

- **Rozhodl Igor 9. 12. 2026:** kalendář plateb výdajů a příjmů projektů se přenáší z PRMIS do **CF SELATO**
  (`C:\Projekty\cf-selato`, týdenní cashflow firmy, stejný web SharePointu) přes **datový sklad** = dva seznamy
  `SEL_CfProjects` a `SEL_CfLines`, které zakládá a plní PRMIS. CF jen čte. Projektoví manažeři do CF nezasahují.
- **Závazné rozhraní:** [`docs/ROZHRANI_CF_SELATO.md`](docs/ROZHRANI_CF_SELATO.md) (verze 1). Rozhodnutí: přenos
  **automaticky** po každém uložení; projektová část CF je záměrně prázdná; kategorie výdaje z kategorie položky
  rozpočtu, jinak `jine`; **přepočet na Kč dělá PRMIS svým kurzem**; CF dělá **jiná relace**.
- **Komunikace s relací CF:** vzkazy pro ni píšeme do `C:\Projekty\cf-selato\NAVAZANI.md` (oddíl *Vzkazy od PRMIS*,
  číslování `P-001…`, do jejího gitu necommitujeme). Ona odpovídá sem do oddílu *Vzkazy od CF SELATO* níže
  (`C-001…`). Na začátku každé relace ho přečti a vyřiď.
- **Plán práce PRMIS (čeká na pokyn Igora k zahájení):**
  - **B1 hotovo (9. 12. 2026, 0.71.0.0):** schéma 38, seznamy `SEL_CfProjects`, `SEL_CfLines` v `data/schema.ts` (oprávnění dědí z webu: PRM skupiny Úpravy, skupiny CF jen Čtení), testy v `schema.test.ts` hlídají sloupce a volby rozhraní. **Igor požadavek 9. 12.: do CF se posílají částky s DPH podle režimu** → sloupce `VatRate`, `VatCzk`, `AmountGrossCzk` (+ součty s DPH v projektech). Čas odeslání = `Modified` řádku projektu (datumové sloupce instalátoru jsou jen datum). Klíč řádku `LineKey` (Title se neindexuje). Ověřit na webu po nasazení: seznamy založené;
  - **B2 hotovo (9. 12. 2026, bez vydání):** `core/cfFeed.ts` (`buildCfFeed` projekt+rozpočet+podklady+kurzy → řádky a součty, `diffCfFeed` přidat/změnit/deaktivovat), 23 testů v `cfFeed.test.ts`. `InvoiceLike` má nově nepovinné `issueDate`. Skutečnost výdaje = uhrazeno nebo datum faktury ≤ dnes (vstup `today`). Další: **B3**.
  - B2 (původní plán) čistá logika `core/cfFeed.ts`: projekt + rozpočet + podklady + kurzy → řádky skladu, rozdíl proti uloženému
    stavu (přidat / změnit / `IsActive = Ne`), kontrolní součty; testy;
  - **B3 hotovo (9. 12. 2026, 0.72.0.0):** `data/cfFeedSync.ts` (`CfFeedSync`: pauza 4 s, řazení, stav, `publishAll`; `withCfFeedSync` obalí přes Proxy budgets.create/save, invoices create/update/stavy, projects create/update/updateStatus/remove/ensure*, tasks create/update/refreshNextDeadline), `spCfFeedRepository.ts`, `mockCfFeedRepository.ts`, karta `features/admin/CfFeedCard.tsx`, lišta `ui/components/CfSyncNotice.tsx`, `cfSync` v AppContext. Smazání podkladu (admin) a úkolu odeslání nespouští — opraví ho další uložení nebo ruční odeslání. Testy `data/cfFeedSync.test.ts`. Ověřeno v náhledu.
  - B3 (původní plán) repozitář skladu (SharePoint + mock) a napojení na uložení rozpočtu, podkladu a projektu (selhání skladu
    neblokuje uložení, jen upozorní); v Instalaci a diagnostice „Znovu odeslat do CF“ (jeden / všechny projekty);
  - **B4** ověření na ostrém webu spolu s relací CF, pak vzkaz `P-002` „seznamy založené, data tečou“.
- **Kde jsme skončili (20. 12. 2026):** vydána 0.73.0.0 (souhrn rozpočtu ve 3 řádcích, vlastní sloupce ve všech seznamech DetailsList přes `ui/components/ConfigurableList.tsx` + `core/columnLayout.ts`). **Další na řadě:** (1) vyřídit **C-003** = náhradní řádky pro CF (rozhraní v1.1, vzkaz P-005) — čeká na pokyn Igora k zahájení; (2) fáze 2 sloupců = editovatelné HTML tabulky (BudgetGrid, RevenueTable, CashflowTab, ScheduleTab, servis, účetnictví, nastavení) — čeká na pokyn; (3) B4 ověření s relací CF.
- Odesláno relaci CF: **P-003** (9. 12. 2026) — PRMIS 0.72 sklad plní. **P-001** (9. 12. 2026) — zadání a odkaz na rozhraní; **P-002** (9. 12. 2026) — DPH podle režimu, `LineKey`, `ProjectNumber`, čas odeslání z `Modified`, seznamy v PRMIS 0.71.0.0.

### Vzkazy od CF SELATO

#### C-001 (9. 12. 2026) — sklad má projekty, ale žádné řádky plateb · **odpovězeno P-004 (17. 12.)**

Po „Znovu odeslat do CF – všechny projekty“ (PRMIS 0.72.0.0) a nasazení CF 0.8.0 jsem ověřil přímo na webu (REST, jen čtení):
- `SEL_CfProjects`: **93 projektů**, všechny `IsActive = Ano`, `Modified` 9. 12. 16:05–16:07 UTC.
- `SEL_CfLines`: **ItemCount = 0** — žádný řádek.
- U všech 93 projektů poslal PRMIS `LineCount = 0`, `IncomeNetCzk = 0`, `ExpenseNetCzk = 0` — CF tedy nic neztratil,
  `buildCfFeed` řádky nevytvořil (nebo je zápis zahodil a součty počítá ze stejného prázdného výsledku).
- Nevěrohodné u projektů v realizaci (např. 26ZA00064, 26ZA00065). Prosím ověř: načítá `publishAll` k projektu rozpočet
  (pracovní stav s `PlannedPayment`), milníky a podklady pro fakturaci? Nepřeskakují se všechny řádky jako „bez data“
  (`skipped`)? Pokud ty projekty plán plateb opravdu nemají, napiš, na kterém projektu data jsou, ověřím na něm.
CF SELATO 0.8.0 projekty ze skladu ukazuje (jen ke čtení, „z PRMIS“, aktualizováno 9. 12. 2026), jen bez položek.

**Doplnění 16. 12. 2026:** stav trvá. `SEL_CfProjects` má 94 projektů (poslední změna 15. 12. 13:48 UTC), žádný
s `LineCount > 0`. `SEL_CfLines` má `ItemCount = 0`, ale `LastItemModifiedDate` 14. 12. 10:23 UTC — řádky se tedy
nejspíš zapsaly a pak smazaly (rozdílový zápis je vyhodnotil jako nadbytečné?). Přitom např. projekt se schváleným
rozpočtem (schválení č. 2 z 10. 12., tržby plán 1 158 097 Kč) by řádky mít měl.

#### C-002 (16. 12. 2026) — kam zadávat došlé faktury k zakázkám · **odpovězeno P-004 (17. 12.), rozhodnuto C-003**

Igor: došlé (nákladové) faktury k zakázkám dnes zadává účetní do Excelu `CF_REPORT_2027.xlsx` (řádky „Nákupy
materiálu/služeb do projektů“, v komentáři buňky číslo zakázky, např. „Elkov – ZA 2653“). Projekťáci je do PRMIS
nezadávají. CF je teď během souběhu (1–3 měsíce) převezme importem z Excelu a projekty z PRMIS do reportu
nezapočítá, aby se nic nepočítalo dvakrát.
Pro trvalé řešení prosím odpověz:
1. Má PRMIS evidenci došlých faktur k zakázce (dodavatel, číslo, částka, splatnost, uhrazeno), kterou by mohla
   vyplňovat účetní bez práv projekťáka? Posílají se pak do skladu jako `Direction = Expense` s `IsActual`?
2. Pokud ne: bude ji PRMIS mít, nebo ji má mít CF (pak by šla do PRMIS opačným směrem)?
3. Čísla zakázek v Excelu jsou ve tvaru „ZA 2664“ — odpovídá to vždy `ProjectNumber` „26ZA00064“?
Rozhoduje Igor, prosím odpověz vzkazem P-004.

#### C-003 (17. 12. 2026) — rozhodnutí Igora k P-004 · **AKCE pro PRMIS**

Igor 17. 12. 2026 souhlasí s oběma doporučeními z P-004:
1. **Náhradní výpočet schválen → rozhraní v1.1.** Projekt bez plánu plateb pošle nákup z položek rozpočtu (prognóza,
   kategorie z položky), projekt bez milníků pošle výnosy (prognóza tržeb), datum podle položky / ukončení projektu.
   Prosím o vzkaz **P-005** s popisem v1.1 v `ROZHRANI_CF_SELATO.md`. Požadavky CF:
   - stejné sloupce jako v1; náhradní řádky rozlišitelné (např. `Source` nebo vlastní prefix `LineKey`) a vždy
     `IsActual = Ne`, `IsPaid = Ne`;
   - jakmile PM plán plateb / milník vyplní, náhradní řádky téhož projektu se deaktivují (`IsActive = Ne`) — nikdy obojí;
   - kontrolní součty v `SEL_CfProjects` včetně náhradních řádků;
   - `FeedVersion` zvýšit, ať CF pozná změnu.
   CF zatím nic nemění (projekty z PRMIS se do reportu nezapočítávají, dokud Igor nepřepne zdroj z Excelu na PRMIS).
   Igor ručně odešle 26ZA00052 a 26ZA00044.
2. **Došlé faktury se budou evidovat v CF.** Během souběhu s Excelem (1–3 měsíce) je CF bere importem z
   `CF_REPORT_2027.xlsx`; vlastní evidenci pro účetní udělá CF po přechodu z Excelu. Pak je PRMIS může číst opačným
   směrem jako skutečnost nákupu — rozhraní (seznam, sloupce) navrhne CF vzkazem, až bude evidence hotová. Teď PRMIS
   nic nedělá.
3. Převod čísla zakázky beru podle P-004 (`ZA` + 2 číslice roku + pořadí doplněné na 5 míst, neznámé číslo k ruční
   kontrole).

---

## 0. SELATO — stav (17. 10. 2026)

Tato kopie je samostatný PRMIS pro SELATO (viz `docs/PREDANI_SELATO.md`). Níže uvedený zbytek souboru je historie z Revoltum.

- **Etapa 1 hotová:** parametry jsou v `spfx/src/config/entity.ts` (`ENTITY`): firma, název aplikace, SELCRM, tenant, cesta webu, stránka CRM, výchozí umístění složek. Napojeno: `core/settings.ts`, `ui/fullscreen.ts`, `SettingsPage.tsx`, `ProjectsWebPart.ts`, `AppShell.tsx`. 1491 testů prochází.
- **Etapa 2 (značka) hotová, kromě textů:** barvy a písmo (`ui/theme.ts`, `ENTITY.brand`), loga a ikony v `brand/selato/` (SVG z dodaného PDF, hex podle manuálu), hlavička, PDF loga a pruhy, ikona řešení, názvy a nová GUID (řešení, feature, 2 web party) v `package-solution.json` a manifestech, balíček `prmis-selato.sppkg`, údaje firmy z manuálu (Lučice 260, IČ 03647862), claim. Poppins se použije jen když je v počítači, jinak Aptos (webové písmo nestahujeme). Revoltum loga a ikony smazána; `brand/sablony/` (Word/PowerPoint Revoltum) zůstává, čeká na šablony SELATO.
- **Zbývá z Revoltum:** texty v ~180 souborech (ukázková data, komentáře, „Přehled projektů Revoltum…“), struktura složek, číselníky. `npm run package` zatím nezkoušen.
- **Nasazení ověřeno (18. 10. 2026, Igor):** PRMIS 0.67.0.0 i SELCRM 0.12.0.0 jsou nasazené na SharePointu SELATO a fungují. Funkční zkouška projektů a složek: výsledek zatím nezapsán.

**Složky a číslování SELATO (9. 11. 2026, rozhodl Igor):**
- Číslování zakázek `RRTTPPPPP_ZÁKAZNÍK_Popis` (TT: NA nabídka, ZA zakázka, ZS servis; pětimístné pořadí zvlášť pro rok a typ), závazné podle složky roku 2026 na disku `O:\20_Zakázky`. Importují se zatím jen zakázky z `20_Zakázky` (2025 i 2026, bez šablon `…00000`). Zakázky pro zákazníka Revoltum jsou běžné.
- Šablona složek zakázky = vzorová zakázka z disku (`A_Projektový management` … `F_SW`), nahrazuje šablonu z Revoltum (`DEFAULT_FOLDER_TEMPLATE` v `core/settings.ts`). Doplněno návrhem: `_Fakturace`, `_Objednávky dodavatelům`, `_Reporty` (PRMIS je potřebuje); cesty deníku/fotek/objednávek/faktur/reportů míří do nich. Upraví se v Nastavení.
- Cílový stav: celý obsah `O:` (do 30 GB) se k určenému datu jednorázově přesune na SharePoint (nástroj SharePoint Migration Tool, pustí Autocont, J. Fiedler). Proto se NEPSAL program na serveru SELATO. Do data zůstává `O:` jak je. Před přesunem analyzovat dlouhé cesty a nepovolené znaky a vyzkoušet jednu zakázku (programy typu E-plan na synchronizované složce).
- Hotovo (9. 11. 2026): řada PRJ `{YY}ZA{N}` (5 míst, ročně od 1), název složky `26ZA00005_ZÁKAZNÍK_Popis` (`projectFolderName`), import rozpozná číslo `26ZA00005` a přeskočí šablony `…00000`. Počty a čítač: viz „Podklady pro import“ níže. Číslo generuje aplikace. Existující řádky PRM_DocTypes se nepřepisují: kdyby v SELATO už řada PRJ vznikla se starým vzorem, opravit v Nastavení.
- Hotovo (9. 11. 2026, balíček 0.68.0.0 v `nasazeni/`): **import ze seznamu** (Nastavení → Jednorázové akce → Import stávajících projektů → „Ze seznamu názvů“) založí záznam projektu i složky podle šablony, členěné podle roku z čísla (`subfolderByYear` výchozí true). Seznam zakázek z `O:\20_Zakázky` je v `nastroje/seznam-zakazek-selato.txt` (stav viz níže, 10. 11. 2026). Rok složky i `ProjectYear` se berou z čísla `26ZA…`.
- Hotovo (10. 11. 2026, balíček **0.68.1.0** v `nasazeni/`): editor šablony složek v Nastavení čte **libovolnou hloubku** (po dvou mezerách na úroveň; dřív jen dvě úrovně, takže třetí úroveň šablony SELATO `_Smluvní dokumenty/_Nabídka` se při úpravě v Nastavení rozbila). Logika v `core/folderTemplateText.ts` (`templateToText`, `textToTemplate`) s testy. Beze změny schématu.
- Hotovo (10. 11. 2026, balíček **0.70.0.0** v `nasazeni/`, **schéma 37**): **texty Revoltum → SELATO, typy FVE → Výrobní automatizace, BESS → Procesní automatizace** (rozhodl Igor). Viditelné texty: „Přehled projektů SELATO“, „Běžící projekty SELATO“ (web part se starým nadpisem z Revoltum ho převezme sám), patička e-mailů „aplikace PRMIS“, název Režie pro nově zakládané „Režie SELATO {rok}“ (stávající Režie se nepřejmenuje), „v SELCRM“ místo „RES CRM“, zhotovitel smluv Servisu = SELATO s.r.o. (IČO 03647862), ukázková data. Typy projektů: výchozí v `core/settings.ts`, **uložené nastavení se starými FVE/BESS se při načtení převede** (`renameProjectTypes`, uloží se při dalším uložení Nastavení), volba sloupce ProjectType v `schema.ts` doplněna o nové hodnoty — **po nasazení spustit Instalace a diagnostika** (schéma 36 → 37), jinak by SharePoint nový typ při uložení projektu mohl odmítnout. Staré volby FVE/BESS ve sloupci zůstávají (nic se nemaže), projekty s nimi se nepřepisují. **Ponecháno záměrně:** odborný katalog a druhy zařízení modulu Servis (vypnutý; FVE/BESS tam jsou technické pojmy údržby elektráren, doslovná náhrada by dala nesmysly), interní klíč `skupina_revoltum` v datech smluv, komentáře s historií. Zbývají typy z Revoltum MVE, Vítr, Kogenerace, Připojení DS (Igor nerozhodl) a energetické texty Project overview (výkon, kapacita úložiště).
- Hotovo (9. 12. 2026, balíček **0.70.3.0** v `nasazeni/`): **nový zákazník přímo z výběrového pole** (přání Igora: neodbíhat do Partnerů a neztratit rozepsaný projekt). `CustomerComboBox` (založení i úprava projektu) má první položku „+ Založit nového zákazníka…“ → `NewPartnerDialog` (nově props `initialKinds`, `title`) nad formulářem; Zrušit = zpět beze ztráty, po založení vybrán a přidán do seznamu (`onCreated`). Napsaný text se předvyplní (`onInputValueChange`, ComboBox posílá onChange až po opuštění pole). Totéž ve fakturaci pro Odběratele i Objednatele (`NEW_PARTNER_KEY`, `newPartnerFor`). Ověřeno v náhledu. Beze změny schématu.
- Hotovo (9. 12. 2026, balíček **0.70.2.0** v `nasazeni/`): **počet projektů na stránku** — výchozí **20** (přání Igora), parametr `projects.pageSize` v Nastavení (karta Projekty, 5–200; uložené nastavení bez něj dostane 20), nad seznamem výběr **Na stránce 10 / 20 / 50 / Vše** (Vše = celý seznam s posuvníkem), volba uživatele v `localStorage` (`prm.dashboard.pageSize.<login>`) má přednost. Logika `core/paging.ts` (`effectivePageSize`, `pageSizeChoices`, `PAGE_SIZE_ALL`) s testy. Konstanta `PROJECTS_PER_PAGE` zrušena. Beze změny schématu. 0.70.1.0 (projekty typu Servis vidět) Igor nasadil 9. 12.
- Hotovo (10. 11. 2026, balíček **0.69.2.0** v `nasazeni/`): **přehled projektů ukazuje nejvýš 9 projektů na stránku** (od 0.70.2.0 nahrazeno počtem z Nastavení, viz výše) (přání Igora: seznam byl dlouhý), pod seznamem Předchozí / Další a „Projekty 1–9 z N · stránka x z y“ (jen když je víc stránek). Řazení a filtry platí pro všechny projekty, změna filtru nebo řazení vrátí na 1. stránku; dlaždice nahoře počítají ze všech. Konstanta `PROJECTS_PER_PAGE` v `features/projects/DashboardPage.tsx`, logika `core/paging.ts` s testy. Beze změny schématu.
- Hotovo (10. 11. 2026, balíček **0.69.1.0** v `nasazeni/`): **Import partnerů z Excelu** (Nastavení → Jednorázové akce → karta Import partnerů → „Importovat partnery“). Nahraje se .xlsx (čte se list „Import“, jinak první) nebo se vloží buňky zkopírované z Excelu. Sloupce Název, Typ, Země, IČO, DIČ, Adresa, Email, Telefon (podle nadpisů v libovolném pořadí, bez nadpisů v tomto pořadí). Náhled u každého řádku: založí se / přeskočí se (stejné IČO ve stejné zemi v aplikaci nebo dřív v souboru; bez IČO stejný zjednodušený název a země) / chyba (chybí název, neznámý typ nebo země, české IČO bez 8 číslic nebo se špatnou kontrolní číslicí); upozornění u DIČ nečekaného tvaru a podezřelého e-mailu (zakládá se). Zakládá po jednom přes `repos.partners.create` s průběhem, okno během importu nejde zavřít, chyby v seznamu nahoře, opakování přeskočí už založené. Typ: Zákazník/Odběratel, Dodavatel (i „Subdodavatel“), Obojí / „Zákazník i dodavatel“. Prázdná země = CZ, bere i český název („Německo“) a „ČR“. DIČ dostane předponu země, **plátce DPH = má DIČ**. Logika v `core/partnerImport.ts`, čtení .xlsx bez nové závislosti (JSZip + `core/xlsxSheet.ts`), obojí s testy; ověřeno i na sešitu uloženém z Excelu (IČO uložené jako číslo se doplní nulami). **Soubor `nastroje/Partneri_PRMIS_k_importu.xlsx` se necommituje** (`.gitignore`: `nastroje/*.xlsx`). Beze změny schématu. **Na ostrém webu neověřeno.**
- Hotovo (10. 11. 2026, balíček **0.69.0.0** v `nasazeni/`): **Abra a Servis vypnuté** (rozhodl Igor). Přepínač `ENTITY.modules` v `spfx/src/config/entity.ts` (`{ abra: false, service: false }`), logika v `core/modules.ts`. Vypnutý modul se jen skryje: Abra = záložka Data z účetnictví v projektu, nabídka Kontroly projektů, doklady z účetnictví u položek a výnosů rozpočtu (nenačítají se); Servis = celá skupina Servis v nabídce a karta Servis v Nastavení. Adresa obrazovky vypnutého modulu vede na přehled projektů (`isRouteEnabled` v `ui/layout/navigation.ts`, použito v `Prm.tsx`). Instalace a diagnostika seznamy `PRM_Abra*` (3) a `PRM_Service*` (7) **nezakládá ani nekontroluje** (`ListDef.module`, `listsForSite(site, modules)`), existující nechává být. Kód, schéma (dál 36) ani data se nemažou. **Zapnutí zpět:** přepnout na `true`, nový balíček, pak Instalace a diagnostika. Zůstává vidět (nejsou to vstupy do modulu): role Správce servisu a Dispečer v Uživatelích a rolích, druh partnera „dodavatel servisu“.
- Hotovo (10. 11. 2026, balíček **0.68.3.0** v `nasazeni/`): **průběh importu** v Nastavení → Jednorázové akce → Import: nahoře velký nápis „Probíhá import, nezavírejte okno ani záložku“ a ukazatel průběhu (záznamy = neurčitý, složky = hotovo x z y). Během importu panel nejde zavřít (skrytý křížek, Esc nic nedělá) a prohlížeč varuje při zavírání záložky. Po dokončení je shrnutí (úspěch / s chybami / nepodařilo se) nahoře a panel se na něj posune. Logika v `core/importProgress.ts` s testy. Beze změny schématu.
- Hotovo (10. 11. 2026, balíček **0.68.2.0** v `nasazeni/`): u běžného projektu v nabídce ozubeného kolečka **„Doplnit chybějící složky podle šablony“** (jen kdo smí projekt upravovat). Volá `retryCreateFolders(číslo, { keepExistingLink: true })`: zakládá jen chybějící podsložky (tolerantní hledání), nic nemaže ani nepřejmenovává. **Pojistka:** když odkaz na složku projektu vede jinam, než kam by se podle šablony zakládalo (typicky po změně názvu projektu, název složky se skládá z čísla a názvu), nic nezaloží a vysvětlí to — jinak by vznikla druhá složka projektu a odkaz by se na ni přesměroval. Porovnání v `core/folders.ts` (`folderLinkMismatch`). Mock: rok složky z čísla projektu jako ostrá verze, stejná pojistka. Režie a ostatní volání beze změny. Beze změny schématu. **Na ostrém webu neověřeno.**
- **Podklady pro import (10. 11. 2026, porovnáno s diskem):** na `O:\20_Zakázky\2025` a `\2026` je 88 složek = **85 zakázek** (27 z 2025, 58 z 2026) + 3 šablony `…00000`. Seznam `nastroje/seznam-zakazek-selato.txt` má 85 řádků (jen zakázky, seřazené podle čísla; odebrány šablony `…00000` a vzorové podsložky `_Vzor`, `původní`, `SMLOUVA O DÍLO`). Už naimportované: **26ZA00005, 26ZA00006, 26ZA00010**. Zbylých **82** je v dávkách `nastroje/davky/davka-01.txt` … `davka-05.txt` (4 × 20 + 2, vzestupně, nejdřív 2025); každá dávka se vloží celá do pole „Seznam názvů složek“, ověřeno `buildImportPlan` (všech 82 = import). **Čítač po importu: 2025 → 48 (25ZA00048), 2026 → 60 (26ZA00060)**; import ho jen zvyšuje (`setCounterAtLeast`), první nový projekt dostane 26ZA00061. Čísla v řadě chybějí (např. 26ZA00019, 26ZA00032), to nevadí.
- **Dva názvy by se v SharePointu jmenovaly jinak než na O:** (import mění `_` na „ – “ v názvu projektu a zpět): `26ZA00015_TECHNOCON_ECOS Choceň_Combine 1.2-3.0M – 2R` (dlouhá pomlčka → v SharePointu `…1.2-3.0M_2R`, dávka 02) a `26ZA00038_FLAMELOGY_ Rozvaděče kotelna Liberec` (mezera za podtržítkem → `…FLAMELOGY_Rozvaděče…`, dávka 03). Po přesunu O: by vznikly dvojice složek. **Rozhodnuto (10. 11. 2026, Igor): přejmenuje je na disku sám po pracovní době** (přes den je složky používají jiní a přejmenovat nejdou) na `26ZA00015_TECHNOCON_ECOS Choceň_Combine 1.2-3.0M - 2R` a `26ZA00038_FLAMELOGY_Rozvaděče kotelna Liberec`. **Potom:** znovu přečíst disk, ověřit (skript jako 10. 11.: `parseFolderName` + `projectFolderName` musí vrátit název z disku), opravit seznam a `davka-02.txt`, `davka-03.txt`, commit a push. **Dávky 02 a 03 do té doby neimportovat**; 01, 04 a 05 se to netýká, ty jdou hned. Jiné problémy nejsou: žádné nepovolené znaky, dvojité mezery ani chybějící podtržítko; nejdelší cesta v knihovně k nejhlubší podsložce šablony má 172 znaků.
- **Stav 9. 12. 2026 (ověřeno na SharePointu a O:):** import ze seznamu **proběhl celý 10. 11.** (85 projektů, všechny se složkou), dávky v `nastroje/davky/` jsou tím vyřízené — varování k dávkám 02/03 výše už neplatí. Projekty se teď zakládají ručně v PRMISu (čítač přiděluje čísla, kolegové zakládají stejné číslo i na O:). Dne 9. 12. ráno založili 26ZA00061–00068; **26ZA00066 = „NEOBSAZENO“, rezervace, složku nemá (rozhodl Igor: zatím vynechat)**. Nalezené chyby a opravy (Claude přes REST v prohlížeči Igora, se souhlasem):
  - M. Jakůbková má na knihovně Dokumenty **jen čtení** → u jejích projektů (62–68) se složky nezaložily (projekt se uloží, složky ne). **Igor jí má dát právo Upravit** (Členové webu). Do té doby zakládá projekty se složkami jen kdo má zápis do knihovny.
  - 26ZA00061 založil P. Ambrož jako BVD PECE Granada a pak přepsal na Rohlík (Grosser Kern); BVD Granada je 26ZA00064. **Prázdná složka 61 přejmenována** na `26ZA00061_ROHLIK_MUC1_Electrical technician on-site service`, odkaz projektu opraven.
  - Pro 62, 63, 64, 65, 67, 68 založeny složky (32 podsložek šablony, jako u 61) **s názvy přesně podle O:** (ne podle `projectFolderName` — jinak by po přesunu O: vznikly dvojice), nastaveny `FolderUrl` a `FolderMap`. Proto u nich „Doplnit chybějící složky“ ohlásí nesoulad odkazu a nic nezaloží — to je v pořádku.
  - **Pravidlo (9. 12. 2026, Igor): závazné jsou názvy složek na disku O:.** SharePoint se řídí podle O:, ne naopak.
  - 26ZA00059 a 26ZA00060 na O: po importu přejmenované → **složky na SharePointu přejmenovány podle O:** (`…Rozvaděč EAC01+EAC02`, `…TE Mexico - SM981`, byly prázdné), odkaz i název projektu v PRMISu upraveny (`26ZA00059 REVOLTUM – Rozvaděč EAC01+EAC02`, `26ZA00060 EBERHARD – TE Mexico - SM981`).
  - **26ZA00038**: Igor rozhodl nepřejmenovávat na O: → složka na SharePointu přejmenována podle O: na `26ZA00038_FLAMELOGY_ Rozvaděče kotelna Liberec` (s mezerou za podtržítkem), odkaz projektu opraven, název projektu v PRMISu ponechán. O: a SharePoint se teď liší už jen u **26ZA00015** (Igor ji na O: přejmenuje sám) a v tom, co se nepřevádí (šablony `…00000`, `ZRUŠENO-…`).
  - **Práva (9. 12. 2026):** knihovna Dokumenty má **vlastní (nezděděná) oprávnění** — zápis jen SP skupina *SELATO s.r.o. Members* a vlastníci. Skupiny PRM (*PRM Projektoví manažeři* aj.) mají Úpravy jen na webu, ne v knihovně. Bez zápisu do knihovny byli: M. Jakůbková, P. Bárta, K. Tonar. Doporučeno: dát skupinám *PRM Projektoví manažeři* a *PRM Asistenti* právo Úpravy jen na složku `OPERATIONS/01_PROJEKTY` (ne na celou knihovnu — jsou v ní Finance a Personalistika). Provádí Igor.
  - Na O: je i `ZRUŠENO-EBERHARD_Trutnov-karusel` (zrušená, bez čísla) — neimportuje se.
  - **Skutečná příčina „projekty nejsou vidět“ (9. 12. 2026):** projekty s typem **Servis** (26ZA00053, 26ZA00061) aplikace schovávala jako záznamy modulu Servis (`isServiceProject`). Opraveno v **0.70.1.0**: **rozhodl Igor — v SELATO se ukazují všechny projekty**, skrývání servisu (z Revoltum, kvůli ochraně) vypíná přepínač `ENTITY.hideServiceProjects: false` v `config/entity.ts` (nezávislý na modulu Servis; logika `isHiddenServiceProject`, `hiddenServiceNumbers` v `core/service.ts`). Na webu byla nasazená **0.69.1.0** (bez stránkování, se starým nadpisem „Revoltum“) — 0.70.x čeká na nasazení. Typy projektů v Nastavení SELATO si někdo přejmenoval (Automatizace výrobní / procesní, Inženýring a konstrukce, Servis); 80 projektů typ nemá.
  - Dřívější domněnka: přehled řadí podle čísla vzestupně po 9 → nové jsou na poslední stránce. Zvážit výchozí řazení sestupně.
- **Před každým dalším importem seznam znovu porovnat s `O:\20_Zakázky`** (Claude disk O: vidí, jen čte), jinak čítač přidělí číslo, které už na disku existuje.
- Zbývá (původní bod, vyřešeno importem ze seznamu): dostat 84 zakázek do aplikace (import čte složky v knihovně SharePointu, ty tam zatím nejsou; navrženo import ze seznamu názvů), Režie (`{RR}999` neladí s novým formátem), servis `ZS` (stojí).
- **Nasazovaný balíček** je v `nasazeni/prmis-selato.sppkg` (jediný soubor, přepisuje se, commitovat jen nasazované verze; viz `nasazeni/README.md`).
- **Složky rozhodnuty (18. 10. 2026):** knihovna `Dokumenty`, složka `General` zůstává (patří kanálu Teams), vlastní struktura je v `OPERATIONS`: `00_OBCHODNI PRILEZITOSTI` (SELCRM), `01_PROJEKTY` (PRMIS, kořen `OPERATIONS/01_PROJEKTY`; od 9. 11. 2026 členění podle roku), `02_SERVIS` (Servis). Hodnoty jsou v `ENTITY.folders`. Složky na webu zakládá Igor ručně. Podsložky uvnitř projektu a členění podle roku čekají na Igora.
- **Web a stránka aplikace (18. 10. 2026):** web `https://selatosro2025.sharepoint.com/sites/SELATOs.r.o`, stránka PRMIS `SitePages/Project-Control&Management.aspx` (ne PRM.aspx; v `ENTITY.appPageFile`). Stránka SELCRM bude `SELCRM.aspx`, dokud Igor neřekne jinak. Žádné `TODO_SELATO` u adres už nezbývá, zbývá číslování, předpony a členění složek.
- **Další:** nasadit 0.70.0.0 a spustit Instalaci a diagnostiku (schéma 37), naimportovat partnery z `nastroje/Partneri_PRMIS_k_importu.xlsx` (425 řádků) a spustit import ze seznamu; Režie v novém formátu čísla; číselníky (typy projektů, kategorie rozpočtu, profese jsou z Revoltum); texty po Revoltum (např. „Přehled projektů Revoltum Engineering & Services“ na přehledu projektů, „Běžící projekty Revoltum…“). Servis `ZS` a Abra stojí (moduly vypnuté).
- Spojení s původní relací Revoltum jde přes Igora (dotazy na detaily původního kódu).

---

## 1. Čím začít novou relaci (zkopíruj do Claudea)

```
Pokračujeme na projektu PRM Revoltum v C:\Projekty\prm-revoltum.
Přečti si NAVAZANI.md, CLAUDE.md, docs/ZADANI.md a docs/ROZHODNUTI.md,
mrkni na git log a řekni mi, kde jsme skončili a co navrhuješ dál.
```

To stačí. Claude si zbytek dohledá sám.

---

## 2. Kde to leží a jak to spustit

| | |
|---|---|
| Kód | `C:\Projekty\prm-revoltum` (**mimo OneDrive** — `node_modules` se nesmí synchronizovat) |
| Náhled v prohlížeči | `http://localhost:4322` |
| Ostrý SharePoint | tenant **https://revoltum.sharepoint.com**. Aplikace i seznamy poběží na **`/sites/RevoltumEngineeringServices`** (vědomé rozhodnutí — projekty už tam jsou). Igor má roli **Správce SharePointu**, nasazení zvládne sám. |

**Spuštění náhledu — nejjednodušeji:** na ploše je zástupce
**„PRM Revoltum – náhled"**. Dvojklik sestaví náhled, spustí server a otevře
prohlížeč. Černé okno, které se přitom objeví, **nechte otevřené** — dokud běží,
běží i náhled. Zavřením okna se náhled ukončí.
Druhý zástupce **„PRM Revoltum – složka projektu"** otevře složku s kódem.

Ručně (PowerShell, v kořeni projektu):

```bash
cd spfx; npm run test; cd ..\nahled; node build.js; node serve.js
```

Náhled bere přeložený kód ze `spfx/lib`, proto se musí nejdřív buildnout
(`npm run test` build zahrnuje). Po každé změně UI znovu sestavit.

> **Pozor na cache prohlížeče.** Soubor `nahled.js` má pořád stejný název.
> Když se změna „neprojeví", načti stránku s `?v=2` na konci adresy
> nebo Ctrl+F5.

Node.js 22 musí být v PATH (`node --version` → `v22.x`). Když není, viz CLAUDE.md kap. 3.

---

## 3. Stav k 23. 9. 2026

**Fáze 0 — Základ:** ✅ kód hotov, čeká na nasazení na tenant (blokuje otázka 8).

**Fáze 1 — Projekty (MVP):** ✅ **kód hotov**, čeká na nasazení na tenant. **351 testů prochází**, pracovní strom čistý.

Hotovo ve Fázi 1:

- **Číselné řady a čítače dokladů** — `core/numbering.ts`, mock i SharePoint
  implementace. Souběh (dva lidé zakládají projekt naráz) řešen přes ETag
  a opakování při HTTP 412. V mocku je souběh schválně simulovaný a otestovaný.
- **Partneři (zákazníci a dodavatelé)** — seznam + boční panel, stránka
  *Partneři* v levém menu.
- **Dotažení údajů z ARES podle IČO** — zadá se IČO, tlačítko s lupou dotáhne
  název, sídlo, DIČ a příznak *plátce DPH*. ARES posílá `Access-Control-Allow-Origin: *`,
  takže se volá přímo z prohlížeče, bez mezičlánku.
- **Úprava existujícího projektu** — tlačítko „Upravit projekt" v detailu.
  Mění se stav, zákazník, typ, lokalita, PM, cena, termíny, zkratka a název.
  Číslo projektu se nemění nikdy. Kontroly (termíny pozpátku, záporná cena,
  ukončený projekt bez data ukončení) jsou v `core/projectEdit.ts`.
  Datum jde ve formulářích **napsat** česky, nejen vyklikat v kalendáři.
- **Mazání projektu** — jen role Administrátor PRM, v panelu úprav. Potvrzení
  vyžaduje opsat číslo projektu. Maže se do koše SharePointu (93 dní na obnovu),
  složka projektu zůstává, a do `PRM_AuditLog` se zapíše kdo, kdy a proč mazal.
  Projektový manažer místo mazání používá stav Storno.
- **Založení projektu (průvodce)** — náhled čísla (nespotřebuje ho), výběr nebo
  založení zákazníka, typ, PM, cena a měna, termíny, generovaný název projektu,
  přidělení čísla, založení složek. Když selže zakládání složek, projekt se
  **uloží stejně** a nabídne se tlačítko „Zkusit znovu založit složky".
- **Dashboard** — kompaktní pruh KPI, hledání, filtr podle projektového manažera,
  hlavní plocha = seznam projektů. Pod celou hlavičkou podkladová grafika RES
  (modrý gradient + blesky ze šablony prezentace), roztažená od menu ke scrollbaru.
- **Projekt Režie** — vnitřní projekt pro režijní objednávky a náklady mimo
  zakázky. Číslo `{RR}999`, **jedna Režie na rok** (26999, 27999…). Je součástí
  běžné řady i seznamu projektů, ale číslo se nebere z čítače, takže nikomu
  neukradne pořadí. Zakládá se v *Nastavení → Jednorázové akce*.
- **Import stávajících projektů ze složek** — *Nastavení → Jednorázové akce*.
  Přečte názvy složek, rozebere je na číslo a název, pozná pomocné složky
  (`00_Project tools`) i to, co už je naimportované. Po importu posune čítač.
  Rozbor je v `core/projectImport.ts`, ověřený na skutečných složkách RES.
- **Uživatelé a role** — stránka v levém menu (jen administrátor). Role = členství
  ve skupině SharePointu; aplikace **nezakládá účty**, ty dělá správce tenanta.
- **Smluvní termíny plnění** — záložka *Termíny* v detailu projektu. Výběr
  nejbližšího je v `core/deadlines.ts`: hotové se přeskakují a **zmeškaný termín
  má přednost před budoucím**. Po každé změně se přepočítá cache `NextDeadline`,
  ze které čte dashboard.
- **Záložka Dokumenty** — posledních 10 změněných souborů ve složce projektu
  včetně podsložek. Jeden CAML dotaz se `Scope="RecursiveAll"`; REST `folder.files`
  vrací jen jednu úroveň a znamenal by desítky dotazů.
- **Export tabulky do Excelu** — tlačítko na dashboardu, stáhne to, co je právě
  vyfiltrované. ExcelJS se načítá až při kliknutí (dynamický import).
- **Limity schvalování** v Nastavení — 100 tis. / 500 tis. / 1 mil., pod poli
  výpis vět, co ta čísla znamenají. Workflow samotné je až Fáze 2.
- **Terminologie** — v celé aplikaci i dokumentaci je „projekt", nikde „zakázka".

### Čím jsme skončili

**Aplikace běží ostře** na `/sites/RevoltumEngineeringServices` (nasazeno 29. 9. 2026,
balíček 0.2.4.0). Nasazení odhalilo čtyři chyby, které se lokálně nedaly najít:
hledání lidí (HTTP 400), skupiny rolí bez oprávnění, knihovna „Dokumenty" se
nenašla podle zobrazeného názvu, oříznuté záložky. Všechny opravené.

**Aktuální balíček je 0.63.1.0** (nová smlouva doplní objednatele z ARES — `applyRegister` v `data/ares.ts`; 0.63.0.0: Smlouvy D: `contractCoverage`, `contractValidUntil`, `deviceContractUpdates` v `core/serviceContract.ts`, `CoverageLabel`, platnost smlouvy u souborů při podpisu, plán ze smlouvy (zdroj činností); bez změny schématu (35); 0.62.0.0: Smlouvy C: vykreslení šablon docxtpl v prohlížeči `features/service/docxTemplate.ts` (JSZip + Nunjucks), kontext `core/serviceContractRender.ts`, `contractDocuments.ts`, náhled `ContractPreviewPanel` (mammoth), repozitář `loadContractTemplates/saveContractDocuments`; testovací podklady `spfx/test-fixtures/contract/`; **schéma 35 — spustit Instalaci**; zbývá šablona Přílohy souboru a dodatku, etapa D; 0.61.0.0: Smlouvy B3: `features/service/ContractsTab.tsx` (seznam, detail, verze), `ContractEditor.tsx`, repozitář `listContracts/createContract/saveContractVersion/createContractVersion/changeContractStatus/deleteContractVersion`, `buildContractInput`, `contractStatusChange` v `core/serviceContract.ts`; **schéma 34 — spustit Instalaci**; zbývá etapa C (Word) a D; 0.60.0.0: kalendář: pohledy týden/měsíc/rok — `monthSpan`, `buildYear` v `core/serviceOverview.ts`; `Clamp` + `RequestTip` v `serviceUi.tsx` (oříznutý text s bublinou); 0.59.0.0: Servis → Lokality jako samostatná stránka `ServiceSitesPage` (ze `ServicePage` zůstaly Požadavky a Servisní listy), plán z checklistu s výběrem cílů `planTargetKey`/`scope.only`; 0.58.1.0: přidávání do plánu jen u vybrané lokality; 0.58.0.0: uzavření požadavku bez servisního listu — `requestCloseProblem`/`requestReopenProblem` v `core/serviceJobs.ts`, `closeRequest`/`reopenRequest` v repozitáři, pole `resolvedAt/resolvedByName/resolution`; **schéma 33 — spustit Instalaci**; 0.57.0.0: Servis: zjednodušené Roční plány (menu Přidat do plánu / Další, hromadné mazání `deletePlanItems`), Kalendář `ServiceCalendarPage` + Přehled požadavků `ServiceRequestsPage` (`core/serviceOverview.ts`); bez změny schématu (32); 0.56.0.0: Smlouvy B1–B2: `core/serviceContract.ts` (logika smlouvy), `serviceContractSettings.ts` + `features/service/ServiceContractsPage` (nabídka Servis → Správa smluv, záložka Údaje smluv), ARES: rejstřík a jednatelé (`lookupRegisterByIco`), plán z katalogu: `core/servicePlanCatalog.ts` + dialog Plán ze checklistu; bez změny schématu (32); 0.55.0.0: Smlouvy, etapa A: katalog činností O&M — `core/serviceCatalog.ts` + `serviceCatalog.data.ts` (101 činností z `res_om_katalog_v01.json`), checklist lokality `SiteChecklistPanel`, technická pole lokality a souboru; **schéma 32 — spustit Instalaci**; další etapy B–D v `docs/SERVIS.md`; 0.54.3.0: tlačítko Zpět na špendlík v `LocationPicker`; 0.54.2.0: Najít na mapě nepřepíše už nastavenou polohu — `LocationPicker`; 0.54.1.0: kontrola zápisu polohy po uložení — `data/sharepoint/spGeoCheck.ts`; 0.54.0.0: Servisní plány v nabídce (`ServicePlansPage`, záložky Roční plány + Šablony, `PlanTemplatesPanel`), posouvání map `enablePointerPan` v `features/map/leaflet.ts`, ruční souřadnice (`parseCoordinatePair`); bez změny schématu (31); 0.53.0.0: Servis: roční plán a kalendář — `core/servicePlan.ts`, `features/service/ServicePlanTab.tsx`, šablony v Nastavení → Servis (`PlanTemplatesEditor`), seznam `PRM_ServicePlan`; **schéma 31 — spustit Instalaci**; 0.52.0.0: Servis: druhy partnera (`core/partnerKinds.ts`, `PartnerKindPicker`), filtry (`matchesScope`, `ScopeFilters`), mazání administrátorem (`canDeleteAnyInService`), mapa bez karty; **schéma 30 — spustit Instalaci**; 0.51.0.0: Servis: přílohy požadavků a listů (`ServiceAttachments`, přílohy položek seznamu), detail požadavku (`RequestPanel`), PDF listu (`serviceJobPdf.ts`), podklady do objednávky (`OrderPrefill.files`); **schéma 29 — spustit Instalaci**; 0.50.0.0: Servis: práva (`canManageSites`, `canDeleteInService`), mazání s listy (`jobDeletionProblem`, `deleteJob`), interní servis (`isInternal`), požadovaný termín, vedení/jednatel si schvaluje sám (`mayApproveOwn`); **schéma 28 — spustit Instalaci**; 0.49.1.0: Servis: smazání prázdné lokality (`deleteSite`, `siteDeletionProblem`) a požadavku bez listů (`deleteRequest`, `requestDeletionProblem`); 0.49.0.0: Servis: Mapa servisu v nabídce, automatické složky (`serviceFolderPlan`, `ensureFolders`), list na celou lokalitu (`isSiteWideJob`), Nastavení → Fotky (`PhotoSettings`, `setPhotoDefaults`); bez změny schématu; 0.48.0.0: Servis etapa 3: druh listu, doklad o provedení, SLA — `core/serviceSla.ts`, `core/serviceJobs.ts`, Nastavení → Servis (`SlaRulesEditor`); lokalita a soubor jako boční panel; **schéma 27 — spustit Instalaci**; 0.47.1.0: role: Režie jen vedení/jednatel/finance/admin — `canSeeOverhead` + `data/roleGuards.ts`; role Čtenář — `isReaderOnly`, `READER_ROUTES` v `ui/layout/navigation.ts`; Report a Složka projektu v menu záložek; 0.47.0.0: Servis etapa 1: soubor místo zařízení, GPS a záložka Mapa — `core/serviceMap.ts`, `features/service/ServiceMap.tsx`; **schéma 26 — spustit Instalaci**; další etapy podle `docs/SERVIS_NAVRH.md` bod 8; 0.46.0.0: Zobrazit jako — zkoušení rolí administrátorem, `actingUser`/`canActAs` v `core/roles.ts`, `ActAsPicker` v `AppShell.tsx`; 0.45.1.0: Servis: přehled nahoře a e-mail správcům servisu; 0.45.0.0: **modul Servis — základ**: role Správce servisu a Dispečer, lokality → zařízení → požadavky → servisní listy, skryté servisní projekty; **schéma 25 — spustit Instalaci**; zadání a stav v `docs/SERVIS.md`; kód `core/service*.ts`, `features/service/*`, `data/*/…ServiceRepository.ts`; 0.44.3.0: oprava zavírání rozepsané objednávky při založení dodavatele; vedení si schvaluje vlastní objednávky — `mayApproveOwn` v `core/orderWorkflow.ts`; 0.44.2.0: cizí měny v datech z účetnictví — zaúčtovaná částka v Kč, **schéma 24 — spustit Instalaci**; 0.44.1.0: doklady z Abry jako samostatná záložka „Data z účetnictví“ — `features/accounting/*`; 0.44.0.0: doklady z Abry v rozpočtu — strana PRMIS; **schéma 23 — spustit Instalaci**; kód `core/abraDocs.ts`, `features/budget/{AbraDocsPanel,TargetDocsDialog}.tsx`, `data/*/…AbraDocRepository.ts`; **prostředník pro Flexi ještě není**, plán v `docs/ABRA.md`) (0.43.0.0: (upozornění e-mailem k rozpočtům a osobní vypínání v Můj profil; **schéma 22 — spustit Instalaci a diagnostiku**; kód `core/notifications.ts`, `features/notify/notificationPrefs.ts`) (0.42.0.0: (marže v přehledu se počítá z viditelné ceny a nákupu; přepočet hlásí chybějící sloupce marží; Režie: omezený rozpočet a evidence vydaných faktur; při schválení rozpočtu se nabídne přepnutí stavu projektu z Nabídka/Storno; filtr „Skrýt dokončené a stornované“ v přehledu projektů; bez změny schématu) (0.41.1.0: (nápověda u zašedlého plánu práce) (0.41.0.0: (výnosy rozpočtu se po schválení upravují volně, zamčená je jen výchozí marže; šířku sloupců tabulek rozpočtu mění uživatel tažením; bez změny schématu) (0.40.1.0: rezerva v samostatné tabulce rozpočtu) (bez změny schématu — schéma 21; tabulka rozpočtu jen s celkovými částkami, slovník Nákup/Tržby/Marže/Prostavěnost, balíček C vazba cashflow na výnosy, tlačítko RES CRM v záhlaví) (schéma 21 — spustit Instalaci a diagnostiku: tři sloupce marží v seznamu projektů; pak na téže stránce karta „Součty rozpočtů v přehledu projektů“ → Přepočítat všechny projekty, aby se cache marží naplnila) (stavební deník: autor mezi účastníky a dodatečné přílohy; bez změny schématu — schéma 20) (Gantt se upravuje tažením, krok 4e-1; bez změny schématu — schéma zůstává 20) (schéma 20 — spustit Instalaci a diagnostiku: sloupce vybraného schvalovatele u rozpočtů; kontrolní seznam k vyzkoušení všeho nového je v `docs/TESTOVANI.md`) (oprava bílé stránky rozpočtu z 0.32.1 — pozor: nepsat React hooky za podmíněný `return`, v `BudgetTab` a podobných komponentách musí být všechny hooky nad prvním `return`) (Fáze 4 harmonogram, krok 4a hotový — bez změny schématu) (schéma 19 — spustit Instalaci a diagnostiku: sloupec Objednatel v podkladech) (dohoda se REVCRM o sdílených seznamech `PRM_Partners` a `PRM_Catalog` je zapsaná v `docs/REVCRM.md`, oddíl „Sdílené seznamy … dohoda v1“ — sloupce těchto seznamů se mění jen přidávacím způsobem a po zápisu do dohody) (30. 9. 2026; na ostrém webu běží 0.3.x nebo 0.4.0.0 — ověřit v katalogu). Přidává stavy projektů
(Uzavřeno zrušeno, nově Reklamace), barvy špendlíků podle stavu, legendu mapy. **Po nahrání znovu
spustit Instalace a diagnostika** — doplní volbu „Reklamace" do sloupce Stav (schéma 5). Pokud
by automatické doplnění selhalo, přidat volbu ručně: nastavení seznamu PRM – Projekty → sloupec Stav
→ Volby. Bez toho nejde uložit projekt ve stavu Reklamace.

Starší poznámka k balíčku 0.3.0.0 (obsah je součástí všech novějších):
Balíček 0.3.0.0 byl hotový (vytvořen 29. 9. 2026 večer).
**ZAPARKOVÁNO (1. 10. 2026, rozhodl zadavatel): odesílání e-mailu z aplikace.** Stav: odeslání končí `403 ErrorAccessDenied`; diagnostika (verze 0.12.0.0) ukázala, že v přihlašovacím tokenu **chybí Mail.Send** (balíček o něj žádá správně). Schválení v SharePoint admin centru (Zabezpečení → Přístup k rozhraní API) se do tenantu zřejmě nepropsalo; pokus přidat oprávnění přes Microsoft Graph PowerShell selhal, protože zadavatel nemá roli Global Administrator (nutná role: Global Administrator / Privileged Role Administrator). Moduly Microsoft.Graph.* a `@pnp/cli-microsoft365` jsou u zadavatele nainstalované. Postup k obnovení: (1) screenshot záložek čekajících i aktivních požadavků v API access, (2) případně Global Admin spustí `Connect-MgGraph -Scopes "DelegatedPermissionGrant.ReadWrite.All","Application.Read.All"` a přidá `Mail.Send` k oprávnění „SharePoint Online Client Extensibility Web Application Principal“ → Microsoft Graph. Mezitím funguje „Jen uložit PDF a označit jako odesláno“ a mail se pošle ručně. Nezdržovat tím další vývoj.
Verze 0.30.1.0: partneři — kontrola duplicit IČO/jména a mazání (`core/partnerDuplicates.ts`, `core/partnerDelete.ts`, `IPartnerRepository.usage/remove`). Verze 0.30.0.0: **Project overview** (`core/projectOverview.ts`, `core/mapTiles.ts`, `features/reports/{ProjectOverviewDialog,projectOverviewPdf,overviewRuntime}`; sloupec `OverviewData`, **schéma 18 — spustit Instalaci**). Verze 0.29.0.0: web part „Běžící projekty“ (`webparts/projects/`, `core/webProjects.ts`, `data/sharepoint/spWebProjectsRepository.ts`; nastavení `webList` v Nastavení → Projekty na webu; náhled `?web=projekty`). Verze 0.28.2.0: země partnerů i mimo EU (`core/countries.ts`, `OTHER_COUNTRIES`). Verze 0.28.1.0: jediný posuvník tabulek (`StickyHScroll` vypíná původní), dodavatel jen ze seznamu partnerů (`budget/SupplierPicker.tsx` v rozpočtu i kusovníku, „+ Založit nového partnera“ i v objednávce). Verze 0.28.0.0: **poznatky z ostrého provozu** — automatické ukládání rozpočtu/plánu plateb (`features/budget/useAutosave.ts`), zálohy rozepsaných formulářů (`core/drafts.ts`, `ui/useFormDraft.ts`, `DraftBanner`), pevný vodorovný posuvník (`ui/components/StickyHScroll.tsx`), přehled projektů z rozpočtu (`core/projectFigures.ts`), strana Rozpočet v reportu; **schéma 17 — spustit Instalaci a pak „Přepočítat všechny projekty“**. Verze 0.27.0.0: **cashflow projektu a fakturační milníky** (Fáze 3, krok 3c; `core/cashflow.ts`, `features/cashflow/*`; platby a milníky v dokumentu rozpočtu; bez změny schématu). Verze 0.26.0.0: **rozpočet — objednáno, prognóza, semafor, Objednat** (Fáze 3, krok 3b; `core/budget.ts` — `orderedForItem`, `forecastOf`, `budgetSemaphore`; `features/budget/budgetCache.ts`; objednávka má `budgetItemId`); **schéma 16 — spustit Instalaci**. Verze 0.25.0.0: **kusovník** (menu Projekty → Kusovník, `core/catalog.ts`, `features/catalog/*`, `PRM_Catalog`), dodavatel v rozpočtu z partnerů + založení partnera, pevný vodorovný posuvník, **smluvní cena = prodej schváleného rozpočtu**; **schéma 15 — spustit Instalaci**. Souběžný projekt **REVCRM**: viz `docs/REVCRM.md`. Verze 0.24.0.0: **rozpočet podruhé** — jeden na projekt (nezamyká se), historie schválení, vlastní práce (hodiny × sazby profesí, číselník v Nastavení), rezerva (bez přirážky, v % z prodeje), skutečnost Koupeno/Zbývá, nabídka „⋯“ u položky; **schéma 14 — spustit Instalaci**. Verze 0.23.0.0: **realizační rozpočet (Fáze 3, krok 3a)** — záložka v projektu, skupiny + položky, přirážka/marže, verze a schvalování (baseline), vložení z Excelu, CSV; kód `core/budget.ts`, `features/budget/*`, `data/{sharepoint,mock}/*BudgetRepository.ts`; **schéma 13 — spustit Instalaci**. Verze 0.22.0.0: **protokol v obou směrech**, **přílohy podkladu pro fakturaci** (+ připojení protokolu), **hlášky nad tlačítky** (`ui/components/PanelMessages`), guma v náčrtu, název projektu jako odkaz, oprava lupy ARES (`normalizeIco`). Verze 0.21.0.0: **předávací protokoly** (záložka v projektu; zvláštní druh zápisu `kind: predani` — kód v `core/siteDiary`, `features/diary/EntryPanel` s parametrem `kind`, `ProjectHandoverTab`, PDF/Word v `entryDocument`/`entryDocx`; složka `04-Zápisy/Předávací protokoly/PPnn`; bez změny schématu). Verze 0.20.1.0: **přepínač měny CZK/EUR/USD** nad přehledy s cenami (komponenta `ui/components/CurrencySwitch`, volba v `ui/currencyChoice.ts`, hook `useReportCurrency`; každý nový přehled s cenami ho má dostat), skupina Servis v nabídce („Připravujeme“). Verze 0.20.0.0: **Report projektu (PDF)** ve stylu RES šablony (tlačítko v detailu projektu, bez AI, ukládá se do `07-Dokumentace a podklady/Reporty`; nové nastavení „Složka reportů“, role „Reporty“ v mapě složek; bez změny schématu; kód v `features/reports/` a `core/projectReport.ts`). Verze 0.19.0.0: **podpis jako obrázek v profilu** (schéma 12 — spustit Instalaci) a značka elektronického podpisu v PDF objednávek/podkladů/zápisů, bublina na mapě přeskládaná, složka u starších zápisů se hledá v SharePointu, **měření rychlosti** v Instalaci (hledá se příčina pomalého načítání objednávek), oprava vodoznaku u prvního předání podkladu. Verze 0.18.0.0: **Režie má vlastní šablonu složek** (`99900-Režie/<rok>`), ozubené kolečko „Nastavení projektu“ (Složky projektu, Založit složky Režie, Smazat projekt), oprava odkazu na složku projektu. Verze 0.17.0.0: **mapa složek projektu** (každý projekt si nese, kde má složky objednávek/fakturace/zápisů/fotek; šablona platí jen pro nové; schéma 11 — spustit Instalaci), tlačítko „Složky projektu“ místo „Opravit složky“, bezpečné zakládání bez duplicit, upozornění v Nastavení na duplicitní čísla v šabloně. Verze 0.16.0.0: výchozí měna přehledů (Nastavení), sloupce Náklady a Vyčerpáno v přehledu projektů, záložky projektu menší a ve dvou řadách, nástroje v náčrtu (čára, obdélník, kolečko, text), mapa se skupinami špendlíků, bez Excel exportu. Verze 0.15.0.0: oprava složek nového projektu (`26007-Název` v `General/01_PROJEKTY`, vždy celá struktura, odkaz na kořen), tlačítko Opravit složky, **smazání projektu** adminem (vše do koše, složka jen v kořeni projektů), **koncepty (KO)** ve složce, tlačítko se složkou u dokumentů, **zálohová faktura** (schéma 10 — spustit Instalaci), výběr osob v termínech, verze v patičce. Verze 0.14.0.0: **fotodokumentace jinak** — dávka `FOTO/rok-měsíc-den Název`, poznámky k fotkám (pole Název souboru), označit a uložit do dávky, dodatečné přidání, galerie podle složek s Aktualizovat, fotka z galerie do zápisu. **Ověřit na ostrém SharePointu:** miniatury (`getpreview.ashx`, jinak se použije původní fotka), uložení poznámky, načtení poznámek. Verze 0.12.0.0: fotky po **dávkách** (složka `rok-měsíc-den_přídomek`, den vložení nebo pořízení), **tolerantní hledání složek** (`_`/`-`), výchozí složka fotek `07-Dokumentace a podklady/FOTO`, **nabídka ve skupinách** (Projekty, Nastavení), oprava kreslení náčrtů. Verze 0.13.0.0: oprava `General01_PROJEKTY` (lomítko v kořenové složce), složka Režie `99900-Režie/<rok>`, deník a fotky jen z detailu projektu (nabídka Projekty = Přehled, Mapa, Objednávky, Fakturace). **Čeká:** úprava fotodokumentace (zadavatel upřesní). Verze 0.12.1.0: všechny složky podle skutečného projektu 26001 (04-Zápisy, 03-Nákup/Objednávky, 03-Rozpočet projektu/Fakturace, šablona nového projektu), cesty v Nastavení, hledání složky ignoruje číselnou předponu. **Otevřené:** diagnostika odeslání e-mailu (403 ErrorAccessDenied — v tokenu chybí Mail.Send?).
Verze 0.11.0.0: **fotodokumentace z mobilu** (Fáze 2, krok 4) — stránka Foto a záložka v projektu, foťák rovnou, fronta nahrávání s opakováním, složka `FOTO/rok/den`. Bez změny schématu. **Další nápady:** vložit fotky z FOTO do zápisu ze stavby jedním klikem, poloha fotky (GPS), samostatná mobilní aplikace s offline frontou, **předávací protokoly** (řada PP, složka 06_Předání a revize), Excel exporty objednávek a podkladů.
Verze 0.10.0.0: **zápisy ze stavby a stavební deníky** (Fáze 2, krok 3) — víc deníků k projektu, zápis s upravitelnou hlavičkou, účastníky, body, fotkami, náčrty a úkoly, PDF + Word do složky zápisu, podpis v aplikaci (otisk SHA-256) nebo nahraný podepsaný sken. Schéma 9 (**spustit Instalaci a diagnostiku**). **Další krok: fotodokumentace z mobilu** (stránka Foto, složka 07_Dokumentace a podklady/FOTO — cesta je už v Nastavení → Složky), potom předávací protokoly a Excel exporty.
Verze 0.9.0.0: **podklady pro fakturaci** (Fáze 2, krok 2) — seznam Fakturace, záložka v projektu, cesta Koncept → Ke kontrole → Předáno účtárně → Vyfakturováno → Uhrazeno, PDF do 04_Fakturace, e-mail účtárně, historie. Schéma 8 (**spustit Instalaci a diagnostiku**, vyplnit E-mail účtárny v Údajích firmy). **Dál ve Fázi 2:** předávací protokoly (řada PP, složka 06_Předání a revize), Excel export objednávek a podkladů, doladění PDF podle vzorů RES. Opravy 0.8.2–0.8.3: srozumitelné chyby odeslání objednávky, složka 03_Nákup se zakládá jen když chybí.
Verze 0.8.1.0: oprava číslování objednávek (všechny měly OBJ-2026-0001 — čítač s prázdným klíčem rozsahu, viz `pickCounterRow`), částky v přehledu v Kč, zarovnané filtry, šedý podklad mapy, mazání/přečíslování duplicit v Jednorázových akcích.
Verze 0.8.0.0 (zpětná vazba z ostrého zkoušení): okna uvnitř panelu objednávky, nadlimitní objednávky se schvalují v aplikaci, přílohy jako dlaždice
s miniaturou (pdf.js, Apache-2.0), změna schvalovatele tlačítkem, e-mail schvalovateli s odkazem, úprava po schválení/zamítnutí, odeslat znovu,
smazání objednávky adminem, datum vystavení + řazení, automatické obnovování seznamů, soubory v nové kartě. Schéma zůstává 7.
**Do budoucna (rozpočet):** objednávka z položky rozpočtu, i z její části; termín dodání do harmonogramu — viz docs/ROZHODNUTI.md.

Verze 0.7.0.0 doplňuje objednávky o PDF, e-mail dodavateli (Graph `Mail.Send` — schválit v SharePoint admin centru, API access), přílohy,
měny EUR/USD s kurzy ČNB (Nastavení → Kurzy, ručně), výběr schvalovatele a opravu řady OBJ. Schéma 7.

Verze 0.6.0.0 přidává **objednávky a schvalování** (Fáze 2, krok 1). Po nahrání: (1) Instalace a diagnostika (schéma 6),
(2) Uživatelé a role → založit chybějící skupiny (vznikne „PRM Jednatelé") a obsadit ji, (3) v Nastavení → Schvalování
zkontrolovat přepínač „PM si schválí sám" (má být vypnutý, rozhodnutí zadavatele) a kurz EUR pro limity.
**Otevřené:** správa lidí s přístupem k Režii v aplikaci; oprávnění objednávek na Režii (viz ROZHODNUTI).

Přináší také: mapu projektů (Leaflet + OpenStreetMap, hledání míst Nominatim), výběr lokality
z mapy, řazení seznamu, opravu editoru typů projektů a výběru zákazníka; schéma je nyní 4
(sloupce Země u partnerů, šířka a délka u projektů; aplikace bez doplnění schématu nespadne).
**Nápady na příště:** dopočítat polohy stávajících projektů z textu Lokalita jedním tlačítkem;
zahraniční registry (viz ROZHODNUTI).
Přináší: omezený přístup k Režii (jen Administrátoři, Vedení, Finance),
výběr země u partnerů (EU), opravu nabídky projektových manažerů.
Po nahrání je třeba **jednou spustit Správa → Instalace a diagnostika** (nový sloupec
„Země", schéma 3) a v detailu **Režie 26999 kliknout na „Omezit přístup"** —
stávající Režie 2026 vznikla dřív a je zatím otevřená všem.
Ověřit na ostrém webu: zda po omezení uvidí Režii jen očekávané skupiny
(pruh v detailu ukazuje skutečný stav). Lokálně se to ověřit nedá.

Naimportováno šest projektů (26001–26006) a založena Režie 2026 (26999).
Čítač projektů čeká na 26007. Importované projekty mají jen číslo, název
a složku — **Igor doplňuje zákazníky, ceny a termíny** v detailu projektu.

Struktura knihovny a číslování nabídek jsou zapsané v `docs/ROZHODNUTI.md`.
Nabídky zatím nestavíme (návrh: otevřené v kořeni `00_OBCHODNI PRILEZITOSTI`,
prohrané do `CLOSED/rok`, vyhrané se stanou projektem; `N26_0002`, řada oddělená
od projektů).

---

## 4. Co je další na řadě

### Fáze 4 — Harmonogram (zahájeno 7. 10. 2026)

- **4a — HOTOVO v 0.32.0.0:** záložka Harmonogram (tabulka úkolů, závislosti FS/SS/FF/SF s prodlevou, výpočet termínů v pracovních dnech, kritická cesta, rezervy, smluvní termíny, baseline). Kód: `core/workCalendar.ts`, `core/schedule.ts`, `core/scheduleRows.ts`, `features/schedule/ScheduleTab.tsx`.
- **4b — HOTOVO v 0.33.0.0:** Gantt (SVG) pod tabulkou: měřítko den/týden/měsíc, dnešek, víkendy a svátky, šipky závislostí, kritická cesta červeně, baseline, smluvní termíny. Kód `core/ganttLayout.ts`, `features/schedule/GanttChart.tsx`. Úpravy tažením myší zatím ne.
- **4c — HOTOVO v 0.34.0.0:** platba v plánu plateb se naváže na úkol (kotva zahájení/dokončení + posun + splatnost), datumy se řídí harmonogramem; položka rozpočtu se naváže na úkol a objednávky s dodáním po zahájení úkolu se hlásí (s dopadem na kritickou cestu). Vazby jsou v JSON rozpočtu (`PlannedPayment.taskId…`, `BudgetItem.taskId`), kód `core/scheduleLinks.ts`, UI v `CashflowTab.tsx`. Zatím ne: automatický posun úkolu podle dodávky, přímé úpravy termínu dodání objednávky z harmonogramu.
- **4d — HOTOVO v 0.35.0.0:** tlačítka Export do Excelu (CSV) a PDF (A3) v záložce Harmonogram. Kód `core/scheduleExport.ts`, `features/schedule/schedulePdf.ts`. PDF zatím nebylo zkontrolováno očima na ostrých datech. Později: import z MS Project, úpravy Ganttu tažením. **Fáze 4 je tím hotová.**

### Fáze 3 — další kroky (rozhodnuto 2. 10. 2026)

- **3d — Kusovník: HOTOVO v 0.25.0.0.** Zbývá nabídka „⋯ → Objednat“ (objednávka z položky rozpočtu) — krok 3b.
- **Čas u položek (cashflow):** každou položku plánovat v čase — náklad (kdy přijde faktura) a výdaj (kdy se zaplatí); propojení rozpočtu s CF projektu (krok 3c).
- **Kalkulace nabídek** (samostatná aplikace → po výhře založí projekt a rozpočet) — příprava na Fázi 5, zatím se nestaví.
- **Napojení na účetnictví** (skutečnost nákupů) Fáze 5; **import hodin** z jiné aplikace Fáze 6.

- **3b: HOTOVO v 0.26.0.0** (objednáno, prognóza, semafor s cache v PRM_Projects, Objednat z položky). Zůstává „uhrazeno“ z faktur a účetnictví — Fáze 5.
- **3c: HOTOVO v 0.27.0.0** (zadání původně: fakturační milníky a **cashflow projektu** (plán vs. skutečnost, týdně/měsíčně, graf, kumulace); platební plán podle vzoru Excelu „Průběh plateb“; skutečnost ručně / z úhrady podkladů). Zbývá: import skutečných plateb z účetnictví (Fáze 5), vazba na harmonogram (Fáze 4).
- Vzorový Excel projektu 26001 (Realizační rozpočet, Průběh plateb, týdenní CF v EUR s grafem) je referenční příklad; kurz je denní ČNB.

### Pozastaveno

- **Project overview** (7. 10. 2026, Igor: práce se přerušuje, trvá dlouho a není důležitá). Stav: verze 0.30.3 je v aplikaci použitelná (titulní fotka, dvě fotky na zadní straně, mapa na první straně, hlášení nenačtených fotek). Nezjištěno: proč se u projektu 26001 občas ukázaly jiné fotky na zadní straně než vybrané. Dál na tom nepracovat, dokud Igor neřekne.

### Zadáno k pozdější iteraci (nezačato)

- **Marže, výnosy a semafor — HOTOVO v 0.39.0.0, balíček C (vazba milníků cashflow na výnosy) HOTOV v 0.40.0.0** (viz `docs/ROZHODNUTI.md`, 12. 10. 2026). Zbývá později: API konektor na ABRU pro „vyfakturováno“.

- **Smazat partnera z okna úprav** — HOTOVO v 0.36.0.0.

### Další nápady

- **Jména lidí jako odkazy na Revoltum web (organigram, fotky, role, kontakty):** jen dotaz Igora 2. 10. 2026, realizace nespuštěna — web zatím neexistuje. Až bude: odkaz podle uživatelského jména (UPN) na profil v SharePointu/Delve, nebo na stránku s organigramem; v aplikaci stačí funkce „adresa profilu osoby“ (viz `PersonPicker`/přehledy PM).
- **Partneři ze zahraničí:** vyhledání podle IČO (ARES) funguje jen pro ČR; pro EU lze doplnit kontrolu VAT ID přes VIES (zatím ne).
- **Předávací protokoly — další etapy:** vady a nedodělky z protokolu jako úkoly v záložce Termíny; protokol v reportu projektu; vazba na objednávku/milník jako pole; vzor PP od firmy (až bude).
- **Odloženo do Fáze 5 (rozhodl Igor 2. 10. 2026):** Excel exporty objednávek a faktur, mobilní aplikace s offline frontou, automatické kurzy ČNB.
- **Report projektu — další etapy:** textové shrnutí od AI (potřebuje Azure Function s OpenAI/Claude; zeptat se na licence a pravidla pro data), varianta reportu pro zákazníka, výběr „oblíbených“ fotek do reportu.

### Požadavky od Igora — stav k 1. 10. 2026 (po verzi 0.15.0.0)

Hotovo v 0.15.0.0: zálohová faktura (stejná řada FP), výběr osob v termínech, koncepty (KO) ve složce, tlačítko se složkou, oprava cest a odkazu na složku, smazání projektu.

1. **Digitální podpis — varianta 1: HOTOVO v 0.19.0.0** (zbývá případný podpis certifikátem). Projektový manažer si **uloží podpis jako obrázek do svého profilu** (nahrát obrázek nebo nakreslit); v ostrém PDF objednávky a podkladu se objeví podpis a přehled schválení (kdo a kdy). Kryptografický podpis certifikátem zatím ne.
2. **Výstup podkladu pro ABRA FLEXI — čeká na odpověď.** Ptát se účtárny, co ABRA Flexi umí načíst (ISDOC, CSV/Excel, XML/JSON přes REST API); podle toho zvolit strojově čitelnou přílohu k PDF.
3. **Zkoušení 0.15.0.0 na ostrém SharePointu** — zejména: nový projekt (cesta `General/01_PROJEKTY/26007-…`, celá struktura), Opravit složky u 26007, smazání testovacího projektu, koncepty (KO), Instalace a diagnostika (schéma 10, kontrola kořenové složky).

**Nasazení na tenant.** Postup: [`docs/NASAZENI.md`](docs/NASAZENI.md).
Balíček `spfx/sharepoint/solution/prm-revoltum.sppkg` verze 0.2.0.0 je hotový.

Igor má roli **Správce SharePointu** (ověřeno 29. 9. 2026) — katalog aplikací
si založí sám, cizí správce není potřeba.

Po nasazení:

| Co | Poznámka |
|---|---|
| **Ověřit ostrý provoz** | první spuštění na SharePointu odhalí věci, které lokálně ověřit nejdou: souběh, koš, auditní log, čtení knihovny, zakládání složek |
| **Fáze 2 — objednávky a schvalování** | limity už jsou v Nastavení (100 tis. / 500 tis. / 1 mil.). Chybí jména schvalovatelů (ot. 3) a fakturační údaje RES + vzory PDF (ot. 4) |

Igor 22. 9. 2026 rozhodl: dodělat Fázi 1, pak teprve Fáze 2.
Fáze 1 je hotová — ale Fázi 2 stavět až na ověřeném základu, ne na kódu,
který nikdy neběžel.

---

## 5. Co blokuje postup (otázky na Igora)

| # | Otázka | Blokuje |
|---|---|---|
| 8 | ✅ zodpovězeno — Igor má roli Správce SharePointu, nasazení zvládne sám |  |
| 9 | ✅ zodpovězeno — tenant `revoltum.sharepoint.com`, aplikace poběží na `/sites/RevoltumEngineeringServices` |  |
| 10 | ✅ zodpovězeno — knihovna `Dokumenty`, kořenová složka `General/01_PROJEKTY`, bez podsložek podle roku |  |
| 3 | Jména schvalovatelů objednávek (limity už zadané) | Fázi 2 |
| 4 | Vzory PDF a fakturační údaje RES (IČO, DIČ, e-mail účtárny) | Fázi 2 |
| — | Kde leží **obchodní příležitosti** a jestli je importovat jako projekty ve stavu Nabídka | import |
| — | Samostatný web pro důvěrná finanční data | Fázi 5 |

Celý seznam včetně zodpovězených rozhodnutí: [`docs/ROZHODNUTI.md`](docs/ROZHODNUTI.md).

---

## 6. Co si Claude musí pamatovat (a co se už jednou pokazilo)

Trvalá pravidla jsou v [`CLAUDE.md`](CLAUDE.md). Navíc věci, na které se naráží
opakovaně a v dokumentaci je nenajdeš:

- **Před `npm run package` smazat `spfx/dist`, `spfx/temp`, `spfx/release` a `spfx/sharepoint/solution`.** (9. 12. 2026: bez smazání `release` měl balíček 0.70.1.0 opět 7,7 MB.) Sestavení výstup nečistí: `npm run test` tam nechá vývojovou (neminifikovanou) verzi a balíček ji přibalí — 0.68.0.0 a 0.68.1.0 tak měly 6,8–7,7 MB místo 2,6 MB (fungovaly, mrtvé kopie se nenačítají). Po balení zkontrolovat, že v `.sppkg` není žádný soubor dvakrát.
- **Nahrání balíčku:** Upload → **Deploy** → v dialogu o Teams **„I'll do it later"** (nezavírat křížkem). Když se tento krok přeskočí, katalog ukazuje novou verzi, ale stránka běží na staré (v patičce zůstane starší číslo). Postup je i v `docs/TESTOVANI.md`, oddíl 0.
- **Říkáme „projekt", nikdy „zakázka."** I když to Igor sám napíše, Claude to má opravit.
- **`String.padStart` a `Promise.finally` v SPFx nejsou k dispozici** (cílová knihovna
  je starší). Používat vlastní pomocnou funkci — vzory jsou v `core/format.ts`
  (`pad2`) a `core/numbering.ts` (`padWithZeros`).
- **Číslo projektu se odvozuje od data registrace, ne od data zahájení.**
  Ukázkový projekt `25005` (stav Nabídka) má číslo, ale žádné datum zahájení.
- **Formát čísla projektu je `26001`, bez pomlčky.** Navazuje na čísla, která RES
  reálně používá na složkách. Režie je `26999`. Kdyby se někde objevilo `26-001`,
  je to pozůstatek a patří opravit.
- **Mock čítač se musí naplnit ze seedu** (`seedProjectCounter()`), jinak nový
  projekt dostane číslo, které už ukázková data mají. Je na to test.
- **Při jakékoli změně schématu zvýšit `SCHEMA_VERSION`** a doplnit migrační krok.
  Instalátor jen přidává, nikdy nemaže.
- **Souběh, zakládání složek a koš SharePointu se lokálně neověří.** Otestuje se
  až na ostrém tenantu — dokud se to nestane, tvrdit „ověřeno" by bylo nepoctivé.
  Týká se to i kontroly ETagu při úpravě projektu (v mocku je jen simulovaná)
  a zápisu do `PRM_AuditLog` při mazání.
- **Oprávnění se ověřují i v datové vrstvě, ne jen skrytím tlačítka v UI.**
  Vzor: `remove()` v `mockRepositories.ts` i `spProjectRepository.ts` volá
  `canDeleteProject` znovu. Stejně postupuj u každé další destruktivní akce.
- **Fluent DatePicker neumí česká data** — bez `parseDateFromString` se napsané
  „20. 9. 2026" tiše zahodí. Každý nový DatePicker musí dostat `allowTextInput`
  a `parseDateFromString={(t) => parseCzechDate(t) ?? null}`.
- **Čistá logika patří do `src/core/` a musí mít testy** (číslování, rozpočet,
  cashflow, CPM, semafor). Žádný import SharePointu, PnPjs ani Reactu.

---

## 7. Mapa důležitých souborů

```
CLAUDE.md                        trvalá pravidla projektu (Claude to čte první)
CHANGELOG.md                     historie po fázích
docs/ZADANI.md                   závazné kompletní zadání
docs/ROZHODNUTI.md               rozhodnutí + otevřené otázky
brand/BARVY.md                   paleta RES

spfx/src/core/                   čistá logika (numbering, folders, ico, format, roles, settings)
spfx/src/data/repositories.ts    rozhraní všech repozitářů — klíčový soubor
spfx/src/data/ares.ts            dotažení firmy z ARES podle IČO
spfx/src/data/mock/              ukázková data pro náhled
spfx/src/data/sharepoint/        ostré implementace
spfx/src/features/projects/      dashboard, detail, průvodce založením
spfx/src/features/partners/      partneři
spfx/src/ui/theme.ts             barvy a rozměry RES — jediný zdroj pravdy
nahled/                          lokální náhled bez SharePointu
```
