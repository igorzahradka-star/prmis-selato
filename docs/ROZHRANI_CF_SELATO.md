# Rozhraní PRMIS → CF SELATO (datový sklad cashflow projektů)

> **Závazná smlouva mezi dvěma aplikacemi.** Vlastník: **PRMIS** (`C:\Projekty\prmis-selato`).
> CF SELATO (`C:\Projekty\cf-selato`) data jen čte. Změnu tohoto dokumentu dělá PRMIS a ohlásí ji
> v `C:\Projekty\cf-selato\NAVAZANI.md` (oddíl *Vzkazy od PRMIS*). Verze rozhraní je v nadpisu oddílu 3.
>
> Rozhodl Igor Zahrádka 9. 12. 2026.

---

## 1. Co a proč

Projektoví manažeři plánují platby dodavatelům a fakturaci zákazníkům **jen v PRMIS**
(realizační rozpočet → plán plateb a fakturační milníky). Celofiremní týdenní cashflow vede
**CF SELATO**. Aby se nic nezadávalo dvakrát, PRMIS po každé změně **zapíše kalendář příjmů
a výdajů projektu do datového skladu** a CF SELATO si ho odtud **přečte**.

- Projektoví manažeři do CF SELATO **nezasahují**. Projekty v CF jsou jen ke čtení (označené „z PRMIS“).
- Projektová část CF SELATO je **záměrně prázdná** — nic se nepřevádí ani nepáruje se starými ručními daty.
- Oba programy běží na **stejném webu** `https://selatosro2025.sharepoint.com/sites/SELATOs.r.o`.
  Žádný server, žádné Azure, žádný servisní účet — zapisuje vždy přihlášený uživatel PRMIS.

## 2. Rozhodnutí (9. 12. 2026, Igor)

| # | Otázka | Rozhodnutí |
|---|---|---|
| 1 | Kdy se přenáší | **Automaticky** při každém uložení v PRMIS, které mění plán plateb, milníky, podklad pro fakturaci nebo údaje projektu. Žádné ruční „odevzdání“. |
| 2 | Stávající projekty v CF | Projektová část CF je **záměrně prázdná**. Žádné párování ani migrace. |
| 3 | Kategorie výdajů | Z **kategorie položky rozpočtu**, ke které platba patří (viz 4.3). Co nejde zařadit → `jine`. |
| 4 | Měna | CF počítá v Kč. **Přepočet dělá PRMIS svým kurzem** (stejným, jaký PRMIS používá ve svém cashflow) a do skladu posílá částku v Kč i původní měnu, částku a použitý kurz. CF nic nepřepočítává. |
| 5 | Kdo co dělá | Zápis = relace PRMIS. Čtení a zobrazení v CF = samostatná relace CF SELATO. |

## 3. Seznamy datového skladu — rozhraní verze 1

Zakládá je **instalátor PRMIS** (Správa → Instalace a diagnostika), na webu SELATO.
Interní názvy sloupců anglicky, zobrazované česky. Verzování zapnuté.
**Oprávnění:** zápis skupiny PRMIS (PRM Administrátoři, PRM Vedení, PRM Projektoví manažeři, PRM Asistenti),
čtení všichni členové webu (tedy i skupiny CF SELATO). CF do seznamů **nikdy nezapisuje**.

### 3.1 `SEL_CfProjects` — „Sklad CF – Projekty“ (jeden řádek = jeden projekt PRMIS)

| Sloupec (interní) | Typ | Význam |
|---|---|---|
| `Title` | Text | Číslo projektu, např. `26ZA00064`. **Jedinečné.** |
| `ProjectName` | Text | Název projektu bez čísla. |
| `CustomerName` | Text | Zákazník. |
| `PmName` | Text | Projektový manažer tak, jak ho vede SharePoint („Příjmení Jméno“). |
| `ProjectStatus` | Text | Stav v PRMIS (Nabídka, Příprava, Realizace, Pozastaveno, Dokončeno, Reklamace, Storno). |
| `IsActive` | Ano/Ne | `Ne` = projekt v CF nezapočítávat (Storno, nebo projekt v PRMIS smazán). Řádky se nemažou. |
| `PublishedAt` | Datum a čas | Kdy PRMIS projekt naposledy zapsal. |
| `PublishedBy` | Text | Kdo uložil změnu, která zápis vyvolala. |
| `LineCount` | Číslo | Počet aktivních řádků v `SEL_CfLines` — kontrolní součet. |
| `TotalIncomeCzk` | Číslo | Součet aktivních příjmů bez DPH v Kč — kontrolní součet. |
| `TotalExpenseCzk` | Číslo | Součet aktivních výdajů bez DPH v Kč — kontrolní součet. |
| `FeedVersion` | Číslo | Verze tohoto rozhraní (teď `1`). |

### 3.2 `SEL_CfLines` — „Sklad CF – Platby projektů“ (jeden řádek = jedna plánovaná platba nebo jeden fakturační milník)

| Sloupec (interní) | Typ | Význam |
|---|---|---|
| `Title` | Text | Klíč řádku `{číslo projektu}/{P|V}/{SourceId}`, např. `26ZA00064/V/pay-7f3a`. **Jedinečný a stálý** (P = příjem, V = výdaj). |
| `ProjectNumber` | Text, index | Číslo projektu (vazba na `SEL_CfProjects.Title`). |
| `Direction` | Volba, index | `prijem` / `vydaj`. |
| `Category` | Volba, index | Už ve tvaru CF: příjem `faktura` / `prognoza`, výdaj `material` / `sluzby` / `jine` (viz 4). |
| `Label` | Text | Popis (text milníku / platby). |
| `AmountNetCzk` | Číslo (2 des.) | **Částka bez DPH v Kč**, vždy kladná; směr určuje `Direction`. Dobropis = záporná. |
| `VatCode` | Volba | Ve tvaru CF: `std21`, `red12`, `rc`, `eu`, `none`. |
| `Currency` | Text | Původní měna (`CZK`, `EUR`, `USD`). |
| `AmountNetOrig` | Číslo (2 des.) | Částka bez DPH v původní měně. |
| `ExchangeRate` | Číslo (4 des.) | Kurz, kterým PRMIS přepočítal (Kč za 1 jednotku; u CZK `1`). |
| `IssueDate` | Datum | Datum faktury (vystavení) — výnos / náklad v čase. |
| `DueDate` | Datum | Datum splatnosti — **kdy peníze přijdou / odejdou**. |
| `DueDays` | Číslo | Splatnost ve dnech (`DueDate − IssueDate`), pro pohodlí CF. |
| `IsActual` | Ano/Ne | Příjem: faktura je opravdu vystavená. Výdaj: platba má skutečné datum faktury dodavatele (není jen odhad). |
| `IsPaid` | Ano/Ne | Uhrazeno. |
| `PaidDate` | Datum | Skutečné datum úhrady (když je). |
| `BudgetCategory` | Text | Kategorie položky rozpočtu v PRMIS (pro kontrolu převodu). |
| `SourceId` | Text, index | Id platby / milníku v PRMIS. |
| `IsActive` | Ano/Ne, index | `Ne` = řádek v PRMIS zmizel (smazaná platba, zrušený milník). **Řádky se nikdy nemažou.** |
| `PublishedAt` | Datum a čas | Kdy PRMIS řádek naposledy zapsal. |

## 4. Pravidla převodu (dělá PRMIS)

### 4.1 Výdaje = plán plateb dodavatelům (`PlannedPayment` v rozpočtu)
- `IssueDate` = datum faktury dodavatele; `DueDate` = splatnost (u vazby na harmonogram už dopočítané).
- Chybí-li datum faktury, `IssueDate = DueDate`. Chybí-li obojí, řádek se **nepošle** (nemá kam do kalendáře).
- `IsPaid` = má datum úhrady; `AmountNetOrig` = skutečná částka, je-li zadaná, jinak plánovaná.
- `VatCode`: `dph21 → std21`, `dph12 → red12`, `reverse → rc`, `neplatce → none`.

### 4.2 Příjmy = fakturační milníky (`IncomeMilestone`)
- Je-li milník navázaný na podklad pro fakturaci ve stavu **Vyfakturováno / Uhrazeno**: `Category = faktura`,
  `IsActual = Ano`, datum vystavení, splatnost a úhrada se berou z podkladu.
- Jinak `Category = prognoza`, `IssueDate` = plánované datum, `DueDate` = plánované datum + splatnost ve dnech.
- Podklad ve stavu **Storno** se nebere; milník bez data se nepošle.
- `VatCode`: sazba 21 → `std21`, 12 → `red12`, 0 → `none`.

### 4.3 Kategorie výdaje (rozhodnutí 3)
Podle kategorie položky rozpočtu, ke které platba patří (bez ohledu na velikost písmen a diakritiku):
název obsahuje „materiál“ → `material`; „služb“, „subdodáv“ nebo „doprav“ → `sluzby`; **vše ostatní a platba
bez položky → `jine`**. (Kategorie se dají v Nastavení PRMIS měnit, proto podle slov, ne podle přesného názvu.)

### 4.4 Měna (rozhodnutí 4)
`AmountNetCzk = AmountNetOrig × ExchangeRate`, zaokrouhleno na haléře. Kurz = ten, který PRMIS v den zápisu
používá ve svém cashflow (kurzy ČNB z `PRM_ExchangeRates`, jinak nouzové z Nastavení).

### 4.5 Kdy a jak se zapisuje
- Po každém uložení rozpočtu (plán plateb, milníky), změně stavu podkladu pro fakturaci a úpravě projektu
  (název, PM, zákazník, stav) PRMIS **přepočítá celý projekt** a zapíše **jen rozdíly**: nové řádky přidá,
  změněné upraví, chybějící označí `IsActive = Ne`. Nakonec aktualizuje řádek projektu v `SEL_CfProjects`.
- Do skladu jde **aktuální plán** (pracovní stav rozpočtu), ne jen schválený.
- Selže-li zápis do skladu, uložení v PRMIS **neselže**; uživatel uvidí upozornění a v diagnostice jde zápis
  zopakovat („Znovu odeslat do CF“). `PublishedAt` v `SEL_CfProjects` ukazuje, jak čerstvá data jsou.

## 5. Co dělá CF SELATO (čtení)

- Čte `SEL_CfProjects` a `SEL_CfLines` (jen `IsActive = Ano`), týden platby si počítá **svým** kalendářem
  (W1 = 1. 1. až první neděle) z `DueDate`, týden výnosu z `IssueDate`.
- Projekty z PRMIS ukazuje jen ke čtení, s označením „z PRMIS“ a časem posledního zápisu.
- Částky nepřepočítává (bere `AmountNetCzk`), DPH dopočítává svou logikou z `VatCode`.
- Do skladu nezapisuje. Vlastní data (režie, banka, …) zůstávají v seznamech `CF_*`.

## 6. Změny rozhraní

Přidání sloupce = nová verze (`FeedVersion`), staré sloupce se nemažou ani nepřejmenovávají.
Každou změnu PRMIS ohlásí v `C:\Projekty\cf-selato\NAVAZANI.md`. Dotazy CF píše do
`C:\Projekty\prmis-selato\NAVAZANI.md`, oddíl *Vzkazy od CF SELATO*.
