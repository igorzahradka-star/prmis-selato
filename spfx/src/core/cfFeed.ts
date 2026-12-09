/**
 * Datový sklad pro CF SELATO — čistá logika bez SharePointu a Reactu.
 *
 * Z projektu, rozpočtu (plán plateb dodavatelům, fakturační milníky), podkladů pro fakturaci a kurzů složí řádky
 * pro seznamy `SEL_CfProjects` a `SEL_CfLines` a porovná je s tím, co už ve skladu je (co přidat, změnit,
 * označit jako neaktivní). Závazné rozhraní: docs/ROZHRANI_CF_SELATO.md (verze 1).
 *
 * Pravidla (rozhodl Igor 9. 12. 2026):
 *  - částky v Kč přepočtené kurzem PRMIS, bez DPH, DPH a s DPH podle režimu (reverse charge, neplátce = DPH 0);
 *  - kategorie výdaje z kategorie položky rozpočtu (materiál / služby), nezařaditelné → `jine`;
 *  - řádky se nikdy nemažou, zmizelé dostanou `isActive = false`.
 */

import { BudgetDoc, PlannedPayment, VAT_REGIMES, VatRegime, round2 } from './budget';
import { InvoiceLike, addDays, dayText, milestoneDueDate, parseDay } from './cashflow';
import { RateTable, asCurrencyCode } from './currency';
import { InvoiceStatus } from './invoiceBases';
import { TaskIndex, applySchedule } from './scheduleLinks';
import { Project, ProjectStatus } from './types';

/** Verze rozhraní — zapisuje se do `SEL_CfProjects.FeedVersion`. */
export const CF_FEED_VERSION = 1;

export type CfDirection = 'prijem' | 'vydaj';
export type CfCategory = 'faktura' | 'prognoza' | 'material' | 'sluzby' | 'jine';
export type CfVatCode = 'std21' | 'red12' | 'rc' | 'eu' | 'none';

/** Řádek `SEL_CfLines`. Datumy jako text `RRRR-MM-DD` (sloupce jsou jen datum). */
export interface CfFeedLine {
  lineKey: string;
  projectNumber: string;
  title: string;
  direction: CfDirection;
  category: CfCategory;
  label: string;
  amountNetCzk: number;
  vatRate: number;
  vatCode: CfVatCode;
  vatCzk: number;
  amountGrossCzk: number;
  currency: string;
  amountNetOrig: number;
  exchangeRate: number;
  issueDate: string;
  dueDate: string;
  dueDays: number;
  isActual: boolean;
  isPaid: boolean;
  paidDate?: string;
  budgetCategory?: string;
  sourceId: string;
  isActive: boolean;
}

/** Řádek `SEL_CfProjects`. */
export interface CfFeedProject {
  projectNumber: string;
  title: string;
  projectName: string;
  customerName: string;
  pmName: string;
  projectStatus: string;
  isActive: boolean;
  lineCount: number;
  incomeNetCzk: number;
  incomeGrossCzk: number;
  expenseNetCzk: number;
  expenseGrossCzk: number;
  feedVersion: number;
}

export interface CfFeedInput {
  project: Pick<Project, 'projectNumber' | 'title' | 'customerName' | 'projectManagerName' | 'status'>;
  /** Rozpočet projektu; bez něj projekt nemá žádné řádky. */
  doc?: BudgetDoc;
  invoices: InvoiceLike[];
  rates: RateTable;
  /** Termíny harmonogramu pro platby navázané na úkol. */
  tasks?: TaskIndex;
  /** Dnešek — faktura dodavatele s datem do dneška se bere jako skutečná. */
  today: Date;
  /** Projekt v PRMIS smazán → v CF nezapočítávat. */
  deleted?: boolean;
}

export interface CfFeed {
  project: CfFeedProject;
  /** Jen aktivní řádky (to, co v PRMIS právě je). */
  lines: CfFeedLine[];
  /** Platby a milníky, které se neposlaly (chybí datum) — pro upozornění uživateli. */
  skipped: string[];
}

// --- převody ------------------------------------------------------------------------------

const plain = (text: string | undefined): string =>
  (text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Kategorie výdaje v CF podle kategorie rozpočtu (podle slov, kategorie se v Nastavení dají měnit). */
export function cfExpenseCategory(budgetCategory: string | undefined): CfCategory {
  const t = plain(budgetCategory);
  if (t.indexOf('material') >= 0) {
    return 'material';
  }
  if (t.indexOf('sluzb') >= 0 || t.indexOf('subdodav') >= 0 || t.indexOf('doprav') >= 0) {
    return 'sluzby';
  }
  return 'jine';
}

export function cfVatCodeForRegime(regime: VatRegime): CfVatCode {
  switch (regime) {
    case 'dph21':
      return 'std21';
    case 'dph12':
      return 'red12';
    case 'reverse':
      return 'rc';
    default:
      return 'none';
  }
}

export function cfVatCodeForRate(rate: number): CfVatCode {
  if (rate === 21) {
    return 'std21';
  }
  if (rate === 12) {
    return 'red12';
  }
  return 'none';
}

/** Kurz PRMIS: Kč za jednotku měny (neznámá měna = koruny). */
export function rateOf(currency: string | undefined, rates: RateTable): number {
  const code = asCurrencyCode(currency);
  return code === 'EUR' ? rates.EUR : code === 'USD' ? rates.USD : 1;
}

/** Částky v Kč: bez DPH, DPH, s DPH. */
export function czkAmounts(amountOrig: number, currency: string | undefined, vatRate: number, rates: RateTable): { net: number; vat: number; gross: number; rate: number } {
  const rate = rateOf(currency, rates);
  const net = round2(amountOrig * rate);
  const vat = round2((net * vatRate) / 100);
  return { net, vat, gross: round2(net + vat), rate };
}

const daysBetween = (from: Date, to: Date): number =>
  Math.max(0, Math.round((new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime() - new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()) / 86400000));

const dayOnly = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Název projektu bez čísla na začátku („26ZA00064_BVD…“ → „BVD…“). */
export function projectNameOf(projectNumber: string, title: string): string {
  const t = (title || '').trim();
  if (projectNumber && t.indexOf(projectNumber) === 0) {
    return t.slice(projectNumber.length).replace(/^[\s_\-–·:]+/, '').trim();
  }
  return t;
}

export const cfLineKey = (projectNumber: string, direction: CfDirection, sourceId: string): string =>
  `${projectNumber}/${direction === 'prijem' ? 'P' : 'V'}/${sourceId}`;

// --- sestavení ----------------------------------------------------------------------------

function expenseLine(projectNumber: string, p: PlannedPayment, doc: BudgetDoc, rates: RateTable, today: Date): CfFeedLine | string {
  const label = p.description || 'Platba dodavateli';
  const due = parseDay(p.dueDate) ?? parseDay(p.invoiceDate);
  if (!due) {
    return `Platba „${label}“ nemá datum faktury ani splatnosti — do CF SELATO se neposlala.`;
  }
  const issue = parseDay(p.invoiceDate) ?? due;
  const paid = parseDay(p.paidDate);
  const amountOrig = paid && p.paidAmount !== undefined ? p.paidAmount : p.amount;
  const vatRate = VAT_REGIMES[p.vat] ? VAT_REGIMES[p.vat].rate : 0;
  const a = czkAmounts(amountOrig, p.currency, vatRate, rates);
  const item = p.itemId ? doc.items.filter((i) => i.id === p.itemId)[0] : undefined;
  const group = item ? doc.groups.filter((g) => g.id === item.groupId)[0] : undefined;
  const budgetCategory = item ? item.category || (group ? group.name : undefined) : undefined;
  return {
    lineKey: cfLineKey(projectNumber, 'vydaj', p.id),
    projectNumber,
    title: `${projectNumber} · ${label}`,
    direction: 'vydaj',
    category: cfExpenseCategory(budgetCategory),
    label,
    amountNetCzk: a.net,
    vatRate,
    vatCode: cfVatCodeForRegime(p.vat),
    vatCzk: a.vat,
    amountGrossCzk: a.gross,
    currency: asCurrencyCode(p.currency),
    amountNetOrig: round2(amountOrig),
    exchangeRate: a.rate,
    issueDate: dayText(issue),
    dueDate: dayText(due),
    dueDays: daysBetween(issue, due),
    isActual: !!paid || (!!parseDay(p.invoiceDate) && issue.getTime() <= dayOnly(today).getTime()),
    isPaid: !!paid,
    paidDate: paid ? dayText(paid) : undefined,
    budgetCategory,
    sourceId: p.id,
    isActive: true
  };
}

/** Složí obsah skladu pro jeden projekt. */
export function buildCfFeed(input: CfFeedInput): CfFeed {
  const { project, doc, rates, today } = input;
  const pn = project.projectNumber;
  const lines: CfFeedLine[] = [];
  const skipped: string[] = [];

  if (doc) {
    applySchedule(doc.payments ?? [], input.tasks ?? {}).forEach((p) => {
      const r = expenseLine(pn, p, doc, rates, today);
      if (typeof r === 'string') {
        skipped.push(r);
      } else {
        lines.push(r);
      }
    });

    const invoiceByNumber = new Map(input.invoices.map((i) => [i.number, i] as [string, InvoiceLike]));
    (doc.income ?? []).forEach((m) => {
      const label = m.description || 'Fakturační milník';
      const linked = m.invoiceNumber ? invoiceByNumber.get(m.invoiceNumber) : undefined;
      const inv = linked && linked.status !== InvoiceStatus.Storno ? linked : undefined;
      const invoiced = !!inv && (inv.status === InvoiceStatus.Vyfakturovano || inv.status === InvoiceStatus.Uhrazeno);
      const planned = parseDay(m.plannedDate);
      const issue = invoiced && inv && inv.issueDate ? dayOnly(inv.issueDate) : planned;
      const due = invoiced && inv && inv.dueDate ? dayOnly(inv.dueDate) : planned ? milestoneDueDate(m, undefined) : issue ? addDays(issue, Math.max(0, m.dueDays)) : undefined;
      if (!issue || !due) {
        skipped.push(`Fakturační milník „${label}“ nemá plánované datum faktury — do CF SELATO se neposlal.`);
        return;
      }
      const amountOrig = invoiced && inv ? inv.amountNet : m.amount;
      const currency = invoiced && inv ? inv.currency : m.currency;
      const vatRate = invoiced && inv ? inv.vatRate : m.vatRate;
      const a = czkAmounts(amountOrig, currency, vatRate, rates);
      const paid = parseDay(m.paidDate) ?? (inv && inv.status === InvoiceStatus.Uhrazeno && inv.paidDate ? dayOnly(inv.paidDate) : undefined);
      lines.push({
        lineKey: cfLineKey(pn, 'prijem', m.id),
        projectNumber: pn,
        title: `${pn} · ${label}`,
        direction: 'prijem',
        category: invoiced ? 'faktura' : 'prognoza',
        label,
        amountNetCzk: a.net,
        vatRate,
        vatCode: cfVatCodeForRate(vatRate),
        vatCzk: a.vat,
        amountGrossCzk: a.gross,
        currency: asCurrencyCode(currency),
        amountNetOrig: round2(amountOrig),
        exchangeRate: a.rate,
        issueDate: dayText(issue),
        dueDate: dayText(due),
        dueDays: daysBetween(issue, due),
        isActual: invoiced,
        isPaid: !!paid,
        paidDate: paid ? dayText(paid) : undefined,
        budgetCategory: undefined,
        sourceId: m.id,
        isActive: true
      });
    });
  }

  const sum = (dir: CfDirection, gross: boolean): number =>
    round2(lines.filter((l) => l.direction === dir).reduce((s, l) => s + (gross ? l.amountGrossCzk : l.amountNetCzk), 0));
  const projectName = projectNameOf(pn, project.title);
  return {
    project: {
      projectNumber: pn,
      title: `${pn} ${projectName}`.trim(),
      projectName,
      customerName: project.customerName || '',
      pmName: project.projectManagerName || '',
      projectStatus: String(project.status || ''),
      isActive: !input.deleted && project.status !== ProjectStatus.Storno,
      lineCount: lines.length,
      incomeNetCzk: sum('prijem', false),
      incomeGrossCzk: sum('prijem', true),
      expenseNetCzk: sum('vydaj', false),
      expenseGrossCzk: sum('vydaj', true),
      feedVersion: CF_FEED_VERSION
    },
    lines,
    skipped
  };
}

// --- rozdíl proti skladu ----------------------------------------------------------------

export interface CfFeedDiff {
  /** Řádky, které ve skladu nejsou. */
  add: CfFeedLine[];
  /** Řádky, které ve skladu jsou, ale liší se (včetně znovu oživených neaktivních). */
  update: CfFeedLine[];
  /** Klíče aktivních řádků skladu, které v PRMIS zmizely → `isActive = false`. */
  deactivate: string[];
}

const LINE_FIELDS: (keyof CfFeedLine)[] = [
  'projectNumber', 'title', 'direction', 'category', 'label', 'amountNetCzk', 'vatRate', 'vatCode', 'vatCzk', 'amountGrossCzk',
  'currency', 'amountNetOrig', 'exchangeRate', 'issueDate', 'dueDate', 'dueDays', 'isActual', 'isPaid', 'paidDate',
  'budgetCategory', 'sourceId', 'isActive'
];

const norm = (v: unknown): unknown => (v === undefined || v === null || v === '' ? '' : typeof v === 'number' ? round2(v) : v);

export function sameCfLine(a: CfFeedLine, b: CfFeedLine): boolean {
  return LINE_FIELDS.every((f) => norm(a[f]) === norm(b[f]));
}

/** Co zapsat do skladu: nové, změněné a zmizelé řádky. Neaktivní řádek, který ve skladu zůstal a v PRMIS není, se nechá být. */
export function diffCfFeed(current: CfFeedLine[], stored: CfFeedLine[]): CfFeedDiff {
  const byKey = new Map(stored.map((s) => [s.lineKey, s] as [string, CfFeedLine]));
  const currentKeys = new Set(current.map((c) => c.lineKey));
  const add: CfFeedLine[] = [];
  const update: CfFeedLine[] = [];
  current.forEach((c) => {
    const s = byKey.get(c.lineKey);
    if (!s) {
      add.push(c);
    } else if (!sameCfLine(c, s)) {
      update.push(c);
    }
  });
  const deactivate = stored.filter((s) => s.isActive && !currentKeys.has(s.lineKey)).map((s) => s.lineKey);
  return { add, update, deactivate };
}
