/**
 * Nastavení aplikace — tvar, výchozí hodnoty a kontrola.
 *
 * Nastavení se ukládá do seznamu `PRM_Settings` jako dvojice klíč/hodnota,
 * kde hodnota je JSON. Tím se dá nastavení rozšiřovat bez zásahu do schématu.
 *
 * Vrstva `core` — žádná závislost na SharePointu.
 */

import { ENTITY } from '../config/entity';
import { CURRENCY_CODES, CurrencyCode } from './currency';
import { DEFAULT_ROLE_GROUPS, RoleGroupMapping } from './roles';
import { DEFAULT_SERVICE_SETTINGS, ServiceSettings, serviceSettingsWithDefaults, validateSlaRules } from './serviceSla';
import { validatePlanTemplates } from './servicePlan';
import { validateContractSettings } from './serviceContractSettings';
import { DEFAULT_WEB_LIST, WebListSettings, validateWebList, webListWithDefaults } from './webProjects';
import { DEFAULT_PROJECTS_PAGE_SIZE, MAX_PAGE_SIZE, MIN_PAGE_SIZE, isValidPageSize, normalizePageSize } from './paging';

/** Klíče v seznamu PRM_Settings. Jeden klíč = jedna položka seznamu. */
export enum SettingKey {
  Folders = 'folders',
  Numbering = 'numbering',
  Projects = 'projects',
  Budget = 'budget',
  Approvals = 'approvals',
  Roles = 'roles',
  Company = 'company',
  WebList = 'webList',
  Links = 'links',
  Service = 'service',
  Photos = 'photos'
}

/** Uzel stromu šablony složek projektu. */
export interface FolderTemplateNode {
  name: string;
  children?: FolderTemplateNode[];
}

/** Nastavení umístění a struktury projektových složek. */
export interface FolderSettings {
  /** Absolutní URL webu, kde leží knihovna projektů. Prázdné = stejný web jako aplikace. */
  siteUrl: string;
  /** Název knihovny dokumentů, např. „Dokumenty" nebo „Shared Documents". */
  libraryTitle: string;
  /** Kořenová složka v knihovně, např. „Projekty". Prázdné = kořen knihovny. */
  rootFolder: string;
  /** Zakládat podsložku podle roku projektu (Projekty/2026/26-014 …). */
  subfolderByYear: boolean;
  /** Šablona složek. Více šablon podle typu projektu se doplní ve Fázi 1. */
  template: FolderTemplateNode[];
  /** Kam se ukládají zápisy a stavební deníky (cesta uvnitř složky projektu; chybějící složky vzniknou při prvním uložení). */
  diaryFolder: string;
  /** Kam se ukládá fotodokumentace (cesta uvnitř složky projektu; uvnitř vznikají složky podle roku a dne). */
  photoFolder: string;
  /** Kam se ukládají PDF objednávek (cesta uvnitř složky projektu). */
  orderFolder: string;
  /** Kam se ukládají PDF podkladů pro fakturaci (cesta uvnitř složky projektu). */
  invoiceFolder: string;
  /** Kam se ukládají PDF reporty ze stavu projektu (cesta uvnitř složky projektu). */
  reportFolder: string;
  /**
   * Šablona složek **projektu Režie** — Režie má jinou strukturu než běžný projekt (nevede se u ní deník, fakturace ani fotky).
   * Složka Režie je `99900-Režie/<rok>`; tato šablona se zakládá uvnitř roku.
   */
  overheadTemplate: FolderTemplateNode[];
  /** Kam se u Režie ukládají PDF objednávek (cesta uvnitř složky Režie; má patřit do šablony Režie). */
  overheadOrderFolder: string;
}

/** Nastavení generování názvu projektu. */
export interface ProjectSettings {
  /**
   * Vzor názvu projektu. Tokeny: {CISLO}, {ZAKAZNIK}, {LOKALITA}, {TYP}, {ROK}.
   * PM může vygenerovaný název před uložením upravit.
   */
  titlePattern: string;
  /** Typy projektů — nabídka v průvodci. */
  projectTypes: string[];
  /** Číslo projektu „Režie" (IsOverhead = true). Vyplní se po jejím založení. */
  overheadProjectNumber: string;
  /**
   * Kolik projektů ukazuje přehled na jedné stránce (5–200, výchozí 20). Uživatel si nad seznamem může zvolit jiný počet
   * (10 / 20 / 50 / vše), volba se pamatuje v jeho prohlížeči.
   */
  pageSize: number;
}

/** Profese s hodinovými sazbami (Kč/h) — číselník pro vlastní práce v rozpočtech projektů. */
export interface Profession {
  id: string;
  name: string;
  /** Nákladová sazba (kolik hodina stojí firmu). */
  costRate: number;
  /** Prodejní sazba (za kolik se hodina prodává). */
  saleRate: number;
}

/** Nastavení rozpočtu a semaforu. */
export interface BudgetSettings {
  /**
   * Číselník profesí pro skupinu Vlastní práce. Při založení rozpočtu si projekt sazby zkopíruje a pak drží vlastní —
   * pozdější změna zde se do už založených rozpočtů nepromítá.
   */
  professions: Profession[];
  /** Kategorie položek realizačního rozpočtu. */
  categories: string[];
  /**
   * Hranice semaforu podle aktuální marže projektu (od nich nahoru): zelená (výchozí 15 %), světle zelená (10 %), žlutá (5 %);
   * pod žlutou je červená, záporná marže je tmavě červená.
   */
  marginGreenPercent: number;
  marginLightGreenPercent: number;
  marginYellowPercent: number;
  /**
   * Výchozí měna **přehledů** (seznam projektů, objednávek, podkladů, KPI, grafy). Částky v jiné měně se přepočítají kurzem ČNB.
   * Doklady samotné zůstávají v měně dokladu (CZK, EUR, USD).
   */
  defaultCurrency: CurrencyCode;
}

/**
 * Nastavení schvalování objednávek (limity bez DPH v Kč).
 *
 * Tři hranice = čtyři pásma; kdo v kterém schvaluje, popisuje
 * `describeApprovalLadder` v `core/approval.ts`.
 */
export interface ApprovalSettings {
  /** Do této částky schvaluje PM projektu. */
  pmLimit: number;
  /** Nad pmLimit do vedeniLimit schvaluje navíc Vedení. */
  vedeniLimit: number;
  /** Nad vedeniLimit schvaluje navíc jednatel. Nad tuto částku jde objednávka na valnou hromadu. */
  jednatelLimit: number;
  /**
   * Objednávka, kterou vystavil sám PM a je do pmLimit, se považuje za schválenou.
   * Vypnuto = i vlastní objednávku PM musí schválit Vedení.
   */
  pmSelfApprovalEnabled: boolean;
  /** Projekt Režie: schvaluje vždy Vedení bez ohledu na částku. */
  overheadRequiresVedeni: boolean;
  /**
   * Kurz eura v korunách, kterým se objednávky v EUR přepočítají **jen pro určení pásma schvalování**
   * (limity jsou v Kč). Na objednávce zůstává částka v eurech.
   */
  eurRateForLimits: number;
  /** Totéž pro americké dolary. Platí, dokud v seznamu kurzů není zapsaný kurz ČNB. */
  usdRateForLimits: number;
  /**
   * Číselník výchozích schvalovatelů: kdo se předvyplní u kroku vedení a jednatele. U kroku projektového
   * manažera je výchozí vždy PM projektu. Žadatel může předvyplněného schvalovatele při odeslání změnit.
   * Bez výchozí osoby smí krok schválit kdokoli z příslušné role.
   */
  defaultApprovers?: {
    vedeni?: { login: string; name: string };
    jednatel?: { login: string; name: string };
  };
}

/** Fakturační a kontaktní údaje firmy pro hlavičky a patičky PDF. */
export interface CompanySettings {
  name: string;
  street: string;
  city: string;
  zip: string;
  ico: string;
  dic: string;
  /** E-mail účtárny — kam chodí podklady pro fakturaci. */
  accountingEmail: string;
  /** Claim do patičky PDF. */
  claim: string;
}

/** Celé nastavení aplikace. */
export interface AppSettings {
  folders: FolderSettings;
  numbering: Record<string, unknown>;
  projects: ProjectSettings;
  budget: BudgetSettings;
  approvals: ApprovalSettings;
  roles: RoleGroupMapping;
  company: CompanySettings;
  /** Seznam běžících projektů na webu (web part „Běžící projekty“). */
  webList: WebListSettings;
  /** Odkazy v záhlaví aplikace (tlačítko „RES CRM“). */
  links: HeaderLinksSettings;
  /** Servis: lhůty SLA (reakce a vyřešení podle druhu a priority požadavku). */
  service: ServiceSettings;
  /** Zmenšení fotek při ukládání přes aplikaci (projekty i servis) — šetří místo v SharePointu. */
  photos: PhotoSettings;
}

/** Fotky nahrané přes aplikaci se zmenší na nejvýš `maxSide` bodů na delší straně a uloží jako JPEG s danou kvalitou (v %). */
export interface PhotoSettings {
  maxSide: number;
  quality: number;
}

export const DEFAULT_PHOTO_SETTINGS: PhotoSettings = { maxSide: 2000, quality: 85 };

/**
 * Odkazy v záhlaví: tlačítko **RES CRM** vede na stránku RES CRM (sesterská aplikace). Prázdná adresa = výchozí
 * `<web>/SitePages/<crmPageFile>` (viz `config/entity.ts`) na stejném webu jako PRMIS.
 */
export interface HeaderLinksSettings {
  showCrm: boolean;
  crmUrl: string;
}

export const DEFAULT_HEADER_LINKS: HeaderLinksSettings = { showCrm: true, crmUrl: '' };

/**
 * Výchozí struktura složek nového projektu — **stejná jako ve skutečných projektech RES** (ověřeno 1. 10. 2026 na projektu 26001).
 * Konvence: dvojčíslí, pomlčka, název (`04-Zápisy`). Je editovatelná v Nastavení.
 */
export const DEFAULT_FOLDER_TEMPLATE: FolderTemplateNode[] = [
  {
    name: 'A_Projektový management',
    children: [
      { name: '_Administrativa' },
      { name: '_Komunikace' },
      { name: '_Fakturace' },
      { name: '_Objednávky dodavatelům' },
      { name: '_Předávací dokumenty' },
      { name: '_Realizační rozpočet' },
      { name: '_Reporty' },
      {
        name: '_Smluvní dokumenty',
        children: [{ name: '_Nabídka' }, { name: '_Objednávka' }, { name: '_Smlouva' }]
      },
      { name: '_Zápisy' },
      { name: '_Zápisy z porad' }
    ]
  },
  { name: 'B_Podklady', children: [{ name: '_Projekční podklady' }, { name: '_Zadávací dokumentace' }] },
  { name: 'C_Foto' },
  {
    name: 'D_Projektová dokumentace',
    children: [
      { name: 'A01_Obvodová schémata - elektrická' },
      { name: 'A02_Obvodová schémata - pneumatická' },
      { name: 'A03_Seznam částí (kusovník materiálu)' },
      { name: 'A04_Seznam materiálů (kabely, hadice)' },
      { name: 'A05_Seznam signálů' },
      { name: 'B00_Návod' },
      { name: 'B01_Posouzení rizik' },
      { name: 'B02_Výchozí revize dle ČSN 60204-1' },
      { name: 'B03_Posouzení shody' },
      { name: 'B04_Prohlášení o shodě' },
      { name: 'B05_Výrobní štítek' }
    ]
  },
  { name: 'E_Dodavatelská dokumentace' },
  { name: 'F_SW' }
];

/** Výchozí struktura složek Režie (návrh — upraví zadavatel v Nastavení). Jiná než u běžného projektu. */
export const DEFAULT_OVERHEAD_TEMPLATE: FolderTemplateNode[] = [
  { name: '01-Objednávky' },
  { name: '02-Smlouvy a pojištění' },
  { name: '03-Faktury přijaté' },
  { name: '04-Ostatní' }
];

/**
 * Výchozí nastavení. Použije se, dokud administrátor nastavení neuloží.
 * Hodnoty označené „upřesní zadavatel" jsou návrh, ne závazek.
 */
export const DEFAULT_SETTINGS: AppSettings = {
  folders: {
    // Rozhodnuto 23. 9. 2026: aplikace poběží na vlastním webu /sites/PRM,
    // ale složky projektů zůstanou tam, kde jsou dnes — na firemním webu,
    // aby lidem dál fungovala synchronizace přes OneDrive a nemuseli nic hledat jinde.
    siteUrl: ENTITY.folders.siteUrl,
    libraryTitle: ENTITY.folders.libraryTitle,
    rootFolder: ENTITY.folders.rootFolder,
    // SELATO: zakázky na disku O:\\20_Zakázky jsou členěné podle roku (2025, 2026), SharePoint je zrcadlí.
    subfolderByYear: true,
    template: DEFAULT_FOLDER_TEMPLATE,
    // SELATO (9. 11. 2026): struktura podle vzorové zakázky na disku O:\\20_Zakázky (A_Projektový management … F_SW). Jen návrh, upraví se v Nastavení.
    diaryFolder: 'A_Projektový management/_Zápisy',
    photoFolder: 'C_Foto',
    orderFolder: 'A_Projektový management/_Objednávky dodavatelům',
    invoiceFolder: 'A_Projektový management/_Fakturace',
    reportFolder: 'A_Projektový management/_Reporty',
    overheadTemplate: DEFAULT_OVERHEAD_TEMPLATE,
    overheadOrderFolder: '01-Objednávky'
  },
  numbering: {},
  projects: {
    titlePattern: '{CISLO} {ZAKAZNIK} – {LOKALITA} – {TYP}',
    projectTypes: [
      'Výrobní automatizace',
      'Procesní automatizace',
      'MVE',
      'Vítr',
      'Kogenerace',
      'Připojení DS',
      'Servis',
      'Režie',
      'Jiné'
    ],
    overheadProjectNumber: '',
    pageSize: DEFAULT_PROJECTS_PAGE_SIZE
  },
  budget: {
    categories: [
      'Materiál',
      'Subdodávky a služby',
      'Vlastní práce',
      'Doprava',
      'Ostatní',
      'Rezerva'
    ],
    professions: [
      'Projektant',
      'Projektový manažer',
      'Technik',
      'Elektromontér',
      'Revizní technik',
      'Stavbyvedoucí',
      'Technik BOZP',
      'Pomocný pracovník',
      'Řidič / doprava',
      'Ostatní'
    ].map((name, i) => ({ id: `p${i + 1}`, name, costRate: 0, saleRate: 0 })),
    marginGreenPercent: 15,
    marginLightGreenPercent: 10,
    marginYellowPercent: 5,
    defaultCurrency: 'CZK'
  },
  approvals: {
    // Zadáno zadavatelem 22. 9. 2026. Dají se kdykoli změnit v Nastavení.
    pmLimit: 100000,
    vedeniLimit: 500000,
    jednatelLimit: 1000000,
    // Rozhodnutí zadavatele (30. 9. 2026): i malou objednávku vystavenou PM schvaluje vedení.
    pmSelfApprovalEnabled: false,
    overheadRequiresVedeni: true,
    eurRateForLimits: 25,
    usdRateForLimits: 23
  },
  roles: DEFAULT_ROLE_GROUPS,
  company: {
    name: ENTITY.companyName,
    street: ENTITY.company.street,
    city: ENTITY.company.city,
    zip: ENTITY.company.zip,
    ico: ENTITY.company.ico,
    dic: ENTITY.company.dic,
    accountingEmail: '',
    claim: ENTITY.company.claim
  },
  webList: DEFAULT_WEB_LIST,
  links: DEFAULT_HEADER_LINKS,
  service: DEFAULT_SERVICE_SETTINGS,
  photos: DEFAULT_PHOTO_SETTINGS
};

/**
 * Doplní chybějící klíče výchozími hodnotami.
 *
 * Proč: nastavení se ukládá po částech a aplikace se v čase rozšiřuje.
 * Když přibude nová volba, starší uložené nastavení ji nemá — a aplikace
 * by spadla na `undefined`. Tohle to ošetří na jednom místě.
 */
export function withDefaults(stored: Partial<AppSettings> | undefined): AppSettings {
  const s = stored ?? {};
  return {
    folders: { ...DEFAULT_SETTINGS.folders, ...(s.folders ?? {}) },
    numbering: { ...DEFAULT_SETTINGS.numbering, ...(s.numbering ?? {}) },
    projects: projectsWithDefaults(s.projects),
    budget: { ...DEFAULT_SETTINGS.budget, ...(s.budget ?? {}) },
    approvals: { ...DEFAULT_SETTINGS.approvals, ...(s.approvals ?? {}) },
    roles: { ...DEFAULT_SETTINGS.roles, ...(s.roles ?? {}) },
    company: { ...DEFAULT_SETTINGS.company, ...(s.company ?? {}) },
    webList: webListWithDefaults(s.webList),
    links: { ...DEFAULT_HEADER_LINKS, ...(s.links ?? {}) },
    service: serviceSettingsWithDefaults(s.service),
    photos: { ...DEFAULT_PHOTO_SETTINGS, ...(s.photos ?? {}) }
  };
}

/**
 * Typy projektů převzaté z Revoltum, které SELATO přejmenovalo (rozhodl Igor 10. 11. 2026). Uložené nastavení je může
 * pořád obsahovat — při načtení se nahradí novým názvem (stejný typ dvakrát se nevypíše). Projekty, které už starý typ
 * uložený mají, se nepřepisují.
 */
export const RENAMED_PROJECT_TYPES: Record<string, string> = {
  FVE: 'Výrobní automatizace',
  BESS: 'Procesní automatizace'
};

/** Typy projektů se starými názvy nahrazenými novými, bez opakování, v původním pořadí. */
export function renameProjectTypes(types: string[]): string[] {
  const out: string[] = [];
  types.forEach((t) => {
    const name = RENAMED_PROJECT_TYPES[t] || t;
    if (out.indexOf(name) === -1) {
      out.push(name);
    }
  });
  return out;
}

function projectsWithDefaults(stored: Partial<AppSettings['projects']> | undefined): AppSettings['projects'] {
  const merged = { ...DEFAULT_SETTINGS.projects, ...(stored ?? {}) };
  return { ...merged, projectTypes: renameProjectTypes(merged.projectTypes || []), pageSize: normalizePageSize(merged.pageSize) };
}

/**
 * Zkontroluje nastavení a vrátí seznam srozumitelných českých problémů.
 * Prázdné pole = nastavení je v pořádku.
 */
export function validateSettings(settings: AppSettings): string[] {
  const problems: string[] = [...validateWebList(settings.webList), ...validateSlaRules(settings.service.slaRules), ...validatePlanTemplates(settings.service.planTemplates), ...validateContractSettings(settings.service.contract)];
  if (!(settings.photos.maxSide >= 600 && settings.photos.maxSide <= 8000)) {
    problems.push('Největší rozměr fotky musí být mezi 600 a 8000 body.');
  }
  if (!isValidPageSize(settings.projects.pageSize)) {
    problems.push(`Počet projektů na stránku musí být celé číslo od ${MIN_PAGE_SIZE} do ${MAX_PAGE_SIZE}.`);
  }
  if (!(settings.photos.quality >= 40 && settings.photos.quality <= 100)) {
    problems.push('Kvalita fotky (JPEG) musí být mezi 40 a 100 %.');
  }
  if (settings.links.crmUrl.trim() !== '' && !/^https?:\/\//i.test(settings.links.crmUrl.trim())) {
    problems.push(`Adresa tlačítka ${ENTITY.crmName} musí začínat https:// (nebo ji nechte prázdnou pro výchozí adresu).`);
  }

  if (!settings.folders.libraryTitle.trim()) {
    problems.push('Není vyplněn název knihovny, kam se zakládají složky projektů.');
  }
  if (settings.folders.template.length === 0) {
    problems.push('Šablona složek je prázdná — u nového projektu by nevznikly žádné podsložky.');
  }
  if (!settings.folders.diaryFolder.trim()) {
    problems.push('Není vyplněna složka zápisů a stavebních deníků.');
  }
  if (!settings.folders.photoFolder.trim()) {
    problems.push('Není vyplněna složka fotodokumentace.');
  }
  if (!settings.folders.orderFolder.trim()) {
    problems.push('Není vyplněna složka objednávek.');
  }
  if (!settings.folders.invoiceFolder.trim()) {
    problems.push('Není vyplněna složka podkladů pro fakturaci.');
  }
  if (!settings.folders.reportFolder.trim()) {
    problems.push('Není vyplněna složka reportů.');
  }
  if (!settings.projects.titlePattern.includes('{CISLO}')) {
    problems.push('Vzor názvu projektu musí obsahovat token {CISLO}, jinak by názvy nebyly jednoznačné.');
  }
  if (settings.projects.projectTypes.length === 0) {
    problems.push('Není zadán žádný typ projektu.');
  }
  if (settings.budget.categories.length === 0) {
    problems.push('Není zadána žádná kategorie rozpočtu.');
  }
  if (CURRENCY_CODES.indexOf(settings.budget.defaultCurrency) === -1) {
    problems.push('Výchozí měna přehledů musí být CZK, EUR nebo USD.');
  }
  if (!(settings.budget.marginGreenPercent > settings.budget.marginLightGreenPercent) || !(settings.budget.marginLightGreenPercent > settings.budget.marginYellowPercent) || settings.budget.marginYellowPercent < 0) {
    problems.push('Hranice semaforu marže musí jít shora dolů: zelená > světle zelená > žlutá a žlutá nesmí být záporná.');
  }
  const a = settings.approvals;
  if (!(a.eurRateForLimits > 0) || !(a.usdRateForLimits > 0)) {
    problems.push('Nouzové kurzy EUR a USD musí být kladná čísla.');
  }
  if (a.pmLimit < 0 || a.vedeniLimit < 0 || a.jednatelLimit < 0) {
    problems.push('Limity schvalování nesmí být záporné.');
  }
  if (a.vedeniLimit < a.pmLimit) {
    problems.push(
      'Limit vedení je nižší než limit projektového manažera. ' +
        'Schvalovací pravidla by se překrývala — limit vedení musí být vyšší.'
    );
  }
  if (a.jednatelLimit < a.vedeniLimit) {
    problems.push(
      'Limit jednatele je nižší než limit vedení. ' +
        'Schvalovací pravidla by se překrývala — limit jednatele musí být vyšší.'
    );
  }

  return problems;
}

/** Nouzové kurzy z Nastavení — použijí se, dokud v seznamu kurzů není zapsaný kurz ČNB. */
export function fallbackRatesOf(a: ApprovalSettings): { EUR: number; USD: number } {
  return { EUR: a.eurRateForLimits, USD: a.usdRateForLimits };
}
