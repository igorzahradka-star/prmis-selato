/**
 * Datový sklad pro CF SELATO v SharePointu: seznamy SEL_CfProjects a SEL_CfLines (schéma 38).
 * Závazné rozhraní: docs/ROZHRANI_CF_SELATO.md. PRMIS zapisuje jménem přihlášeného uživatele, CF SELATO jen čte.
 * Nic se nemaže — zmizelý řádek dostane IsActive = Ne.
 */

import { WebPartContext } from '@microsoft/sp-webpart-base';
import { CfCategory, CfDirection, CfFeedDiff, CfFeedLine, CfFeedProject, CfVatCode } from '../../core/cfFeed';
import { dayText, parseDay } from '../../core/cashflow';
import { toDate } from '../../core/format';
import { ICfFeedRepository } from '../repositories';
import { describeSpError, getSp } from './spContext';

export const CF_PROJECTS_LIST = 'SEL_CfProjects';
export const CF_LINES_LIST = 'SEL_CfLines';

const LINE_SELECT = [
  'Id', 'Title', 'LineKey', 'ProjectNumber', 'Direction', 'Category', 'Label', 'AmountNetCzk', 'VatRate', 'VatCode', 'VatCzk',
  'AmountGrossCzk', 'Currency', 'AmountNetOrig', 'ExchangeRate', 'IssueDate', 'DueDate', 'DueDays', 'IsActual', 'IsPaid',
  'PaidDate', 'BudgetCategory', 'SourceId', 'IsActive'
];
const PROJECT_SELECT = [
  'Id', 'Title', 'ProjectNumber', 'ProjectName', 'CustomerName', 'PmName', 'ProjectStatus', 'IsActive', 'LineCount',
  'IncomeNetCzk', 'IncomeGrossCzk', 'ExpenseNetCzk', 'ExpenseGrossCzk', 'FeedVersion', 'Modified'
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

/** Datum `RRRR-MM-DD` → hodnota pro sloupec „jen datum“ (stejně jako ostatní seznamy PRMIS: místní půlnoc v ISO). */
const toSpDay = (text: string | undefined): string | null => {
  const d = parseDay(text);
  return d ? d.toISOString() : null;
};
const fromSpDay = (value: unknown): string | undefined => {
  const d = toDate(value as string | undefined);
  return d ? dayText(d) : undefined;
};
const odataText = (s: string): string => s.replace(/'/g, "''");

export function lineToSp(l: CfFeedLine): Row {
  return {
    Title: l.title.slice(0, 255),
    LineKey: l.lineKey,
    ProjectNumber: l.projectNumber,
    Direction: l.direction,
    Category: l.category,
    Label: l.label.slice(0, 255),
    AmountNetCzk: l.amountNetCzk,
    VatRate: l.vatRate,
    VatCode: l.vatCode,
    VatCzk: l.vatCzk,
    AmountGrossCzk: l.amountGrossCzk,
    Currency: l.currency,
    AmountNetOrig: l.amountNetOrig,
    ExchangeRate: l.exchangeRate,
    IssueDate: toSpDay(l.issueDate),
    DueDate: toSpDay(l.dueDate),
    DueDays: l.dueDays,
    IsActual: l.isActual,
    IsPaid: l.isPaid,
    PaidDate: toSpDay(l.paidDate),
    BudgetCategory: l.budgetCategory ?? null,
    SourceId: l.sourceId,
    IsActive: l.isActive
  };
}

export function lineFromSp(r: Row): CfFeedLine {
  return {
    lineKey: r.LineKey || '',
    projectNumber: r.ProjectNumber || '',
    title: r.Title || '',
    direction: r.Direction as CfDirection,
    category: r.Category as CfCategory,
    label: r.Label || '',
    amountNetCzk: Number(r.AmountNetCzk) || 0,
    vatRate: Number(r.VatRate) || 0,
    vatCode: r.VatCode as CfVatCode,
    vatCzk: Number(r.VatCzk) || 0,
    amountGrossCzk: Number(r.AmountGrossCzk) || 0,
    currency: r.Currency || '',
    amountNetOrig: Number(r.AmountNetOrig) || 0,
    exchangeRate: Number(r.ExchangeRate) || 0,
    issueDate: fromSpDay(r.IssueDate) || '',
    dueDate: fromSpDay(r.DueDate) || '',
    dueDays: Number(r.DueDays) || 0,
    isActual: !!r.IsActual,
    isPaid: !!r.IsPaid,
    paidDate: fromSpDay(r.PaidDate),
    budgetCategory: r.BudgetCategory || undefined,
    sourceId: r.SourceId || '',
    isActive: r.IsActive !== false
  };
}

export function projectToSp(p: CfFeedProject): Row {
  return {
    Title: p.title.slice(0, 255),
    ProjectNumber: p.projectNumber,
    ProjectName: p.projectName.slice(0, 255),
    CustomerName: p.customerName.slice(0, 255),
    PmName: p.pmName.slice(0, 255),
    ProjectStatus: p.projectStatus,
    IsActive: p.isActive,
    LineCount: p.lineCount,
    IncomeNetCzk: p.incomeNetCzk,
    IncomeGrossCzk: p.incomeGrossCzk,
    ExpenseNetCzk: p.expenseNetCzk,
    ExpenseGrossCzk: p.expenseGrossCzk,
    FeedVersion: p.feedVersion
  };
}

export class SpCfFeedRepository implements ICfFeedRepository {
  public constructor(private readonly context: WebPartContext) {}

  public async isAvailable(): Promise<boolean> {
    try {
      const sp = getSp(this.context);
      await Promise.all([sp.web.lists.getByTitle(CF_PROJECTS_LIST).select('Id')(), sp.web.lists.getByTitle(CF_LINES_LIST).select('Id')()]);
      return true;
    } catch {
      return false;
    }
  }

  public async listLines(projectNumber: string): Promise<CfFeedLine[]> {
    return (await this.lineRows(projectNumber)).map(lineFromSp);
  }

  public async listProjects(): Promise<(CfFeedProject & { modified?: Date })[]> {
    try {
      const rows: Row[] = await getSp(this.context).web.lists.getByTitle(CF_PROJECTS_LIST).items.select(...PROJECT_SELECT).top(5000)();
      return rows.map((r) => ({
        projectNumber: r.ProjectNumber || '',
        title: r.Title || '',
        projectName: r.ProjectName || '',
        customerName: r.CustomerName || '',
        pmName: r.PmName || '',
        projectStatus: r.ProjectStatus || '',
        isActive: r.IsActive !== false,
        lineCount: Number(r.LineCount) || 0,
        incomeNetCzk: Number(r.IncomeNetCzk) || 0,
        incomeGrossCzk: Number(r.IncomeGrossCzk) || 0,
        expenseNetCzk: Number(r.ExpenseNetCzk) || 0,
        expenseGrossCzk: Number(r.ExpenseGrossCzk) || 0,
        feedVersion: Number(r.FeedVersion) || 0,
        modified: toDate(r.Modified)
      }));
    } catch (error) {
      throw new Error(describeSpError(error, 'Sklad CF – Projekty se nepodařilo načíst (spusťte Instalace a diagnostika)'));
    }
  }

  public async write(project: CfFeedProject, diff: CfFeedDiff): Promise<void> {
    const sp = getSp(this.context);
    try {
      const lines = sp.web.lists.getByTitle(CF_LINES_LIST);
      const existing = await this.lineRows(project.projectNumber);
      const idOf = new Map(existing.map((r) => [r.LineKey as string, r.Id as number] as [string, number]));
      for (const l of diff.add) {
        const id = idOf.get(l.lineKey);
        if (id) {
          await lines.items.getById(id).update(lineToSp(l));
        } else {
          await lines.items.add(lineToSp(l));
        }
      }
      for (const l of diff.update) {
        const id = idOf.get(l.lineKey);
        if (id) {
          await lines.items.getById(id).update(lineToSp(l));
        } else {
          await lines.items.add(lineToSp(l));
        }
      }
      for (const key of diff.deactivate) {
        const id = idOf.get(key);
        if (id) {
          await lines.items.getById(id).update({ IsActive: false });
        }
      }
      // Řádek projektu se přepíše vždy — Změněno (Modified) = čas posledního odeslání.
      const projects = sp.web.lists.getByTitle(CF_PROJECTS_LIST);
      const found: Row[] = await projects.items
        .select('Id')
        .filter(`ProjectNumber eq '${odataText(project.projectNumber)}'`)
        .top(1)();
      if (found.length > 0) {
        await projects.items.getById(found[0].Id).update(projectToSp(project));
      } else {
        await projects.items.add(projectToSp(project));
      }
    } catch (error) {
      throw new Error(describeSpError(error, `Projekt ${project.projectNumber} se nepodařilo odeslat do CF SELATO`));
    }
  }

  private async lineRows(projectNumber: string): Promise<Row[]> {
    return getSp(this.context)
      .web.lists.getByTitle(CF_LINES_LIST)
      .items.select(...LINE_SELECT)
      .filter(`ProjectNumber eq '${odataText(projectNumber)}'`)
      .top(5000)();
  }
}
