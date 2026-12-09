import { BudgetDoc, BudgetItem, IncomeMilestone, PlannedPayment, newMilestone, newPayment } from './budget';
import { InvoiceLike } from './cashflow';
import { RateTable } from './currency';
import { InvoiceStatus } from './invoiceBases';
import { ProjectStatus } from './types';
import {
  CF_FEED_VERSION,
  CfFeedInput,
  CfFeedLine,
  buildCfFeed,
  cfExpenseCategory,
  cfLineKey,
  cfVatCodeForRate,
  cfVatCodeForRegime,
  diffCfFeed,
  projectNameOf
} from './cfFeed';

const RATES = { EUR: 25, USD: 20, source: { EUR: 'zapsaný', USD: 'zapsaný' } } as RateTable;
const TODAY = new Date(2026, 11, 9);
const groups = [
  { id: 'gm', name: 'Materiál', kind: 'standard' as const, defaultMarkupPercent: 0 },
  { id: 'gs', name: 'Subdodávky', kind: 'standard' as const, defaultMarkupPercent: 0 },
  { id: 'gp', name: 'Vlastní práce', kind: 'prace' as const, defaultMarkupPercent: 0 }
];
const item = (id: string, groupId: string, category?: string): BudgetItem => ({ id, groupId, description: id, currency: 'CZK', quantity: 1, unitCost: 1000, category });
const items = [item('mat', 'gs', 'Materiál'), item('sub', 'gm', 'Subdodávky a služby'), item('gsonly', 'gs'), item('prace', 'gp', 'Vlastní práce')];
const pay = (extra: Partial<PlannedPayment> = {}): PlannedPayment => ({ ...newPayment('mat', 'Kabely', 'CZK'), id: 'p1', amount: 1000, vat: 'dph21', dueDate: '2026-12-20', ...extra });
const mil = (extra: Partial<IncomeMilestone> = {}): IncomeMilestone => ({ ...newMilestone('CZK'), id: 'm1', description: 'Záloha', amount: 10000, vatRate: 21, dueDays: 14, plannedDate: '2026-12-15', ...extra });
const doc = (payments: PlannedPayment[], income: IncomeMilestone[] = []): BudgetDoc => ({ groups, items, rates: [], payments, income });
const project = { projectNumber: '26ZA00064', title: '26ZA00064_BVD PECE – Granada', customerName: 'BVD', projectManagerName: 'Tonar Jan', status: ProjectStatus.Realizace };
const input = (d: BudgetDoc | undefined, extra: Partial<CfFeedInput> = {}): CfFeedInput => ({ project, doc: d, invoices: [], rates: RATES, today: TODAY, ...extra });
const one = (d: BudgetDoc, extra: Partial<CfFeedInput> = {}): CfFeedLine => buildCfFeed(input(d, extra)).lines[0];

describe('převody kategorií a DPH', () => {
  it('kategorie výdaje podle slov, bez ohledu na diakritiku a velikost písmen', () => {
    expect(cfExpenseCategory('Materiál')).toBe('material');
    expect(cfExpenseCategory('MATERIAL elektro')).toBe('material');
    expect(cfExpenseCategory('Subdodávky a služby')).toBe('sluzby');
    expect(cfExpenseCategory('Služby')).toBe('sluzby');
    expect(cfExpenseCategory('Doprava')).toBe('sluzby');
    expect(cfExpenseCategory('Vlastní práce')).toBe('jine');
    expect(cfExpenseCategory('Rezerva')).toBe('jine');
    expect(cfExpenseCategory(undefined)).toBe('jine');
  });
  it('kódy DPH ve tvaru CF', () => {
    expect(cfVatCodeForRegime('dph21')).toBe('std21');
    expect(cfVatCodeForRegime('dph12')).toBe('red12');
    expect(cfVatCodeForRegime('reverse')).toBe('rc');
    expect(cfVatCodeForRegime('neplatce')).toBe('none');
    expect(cfVatCodeForRate(21)).toBe('std21');
    expect(cfVatCodeForRate(12)).toBe('red12');
    expect(cfVatCodeForRate(0)).toBe('none');
  });
  it('název projektu bez čísla a klíč řádku', () => {
    expect(projectNameOf('26ZA00064', '26ZA00064_BVD PECE – Granada')).toBe('BVD PECE – Granada');
    expect(projectNameOf('26ZA00064', 'Jiný název')).toBe('Jiný název');
    expect(cfLineKey('26ZA00064', 'vydaj', 'p1')).toBe('26ZA00064/V/p1');
    expect(cfLineKey('26ZA00064', 'prijem', 'm1')).toBe('26ZA00064/P/m1');
  });
});

describe('výdaje — plán plateb', () => {
  it('částka v Kč bez DPH, DPH a s DPH podle režimu', () => {
    const l = one(doc([pay()]));
    expect(l).toMatchObject({
      lineKey: '26ZA00064/V/p1', direction: 'vydaj', category: 'material', label: 'Kabely', title: '26ZA00064 · Kabely',
      amountNetCzk: 1000, vatRate: 21, vatCode: 'std21', vatCzk: 210, amountGrossCzk: 1210,
      currency: 'CZK', amountNetOrig: 1000, exchangeRate: 1, sourceId: 'p1', isActive: true, budgetCategory: 'Materiál'
    });
  });
  it('reverse charge a neplátce: DPH 0, s DPH = bez DPH', () => {
    expect(one(doc([pay({ vat: 'reverse' })]))).toMatchObject({ vatRate: 0, vatCode: 'rc', vatCzk: 0, amountGrossCzk: 1000 });
    expect(one(doc([pay({ vat: 'neplatce' })]))).toMatchObject({ vatRate: 0, vatCode: 'none', vatCzk: 0, amountGrossCzk: 1000 });
    expect(one(doc([pay({ vat: 'dph12' })]))).toMatchObject({ vatRate: 12, vatCode: 'red12', vatCzk: 120, amountGrossCzk: 1120 });
  });
  it('cizí měna se přepočte kurzem PRMIS, kurz a původní částka jdou vedle', () => {
    expect(one(doc([pay({ currency: 'EUR', amount: 100.5 })]))).toMatchObject({ currency: 'EUR', amountNetOrig: 100.5, exchangeRate: 25, amountNetCzk: 2512.5, vatCzk: 527.63, amountGrossCzk: 3040.13 });
  });
  it('kategorie z položky, bez kategorie podle skupiny, bez položky jiné', () => {
    expect(one(doc([pay({ itemId: 'sub' })])).category).toBe('sluzby');
    expect(one(doc([pay({ itemId: 'gsonly' })]))).toMatchObject({ category: 'sluzby', budgetCategory: 'Subdodávky' });
    expect(one(doc([pay({ itemId: 'prace' })])).category).toBe('jine');
    expect(one(doc([pay({ itemId: undefined })]))).toMatchObject({ category: 'jine', budgetCategory: undefined });
  });
  it('datumy: bez data faktury = splatnost, bez splatnosti = datum faktury, bez obou se neposílá', () => {
    expect(one(doc([pay({ invoiceDate: '2026-12-01', dueDate: '2026-12-31' })]))).toMatchObject({ issueDate: '2026-12-01', dueDate: '2026-12-31', dueDays: 30 });
    expect(one(doc([pay({ invoiceDate: undefined, dueDate: '2026-12-31' })]))).toMatchObject({ issueDate: '2026-12-31', dueDays: 0 });
    expect(one(doc([pay({ invoiceDate: '2026-12-05', dueDate: undefined })]))).toMatchObject({ issueDate: '2026-12-05', dueDate: '2026-12-05' });
    const f = buildCfFeed(input(doc([pay({ invoiceDate: undefined, dueDate: undefined })])));
    expect(f.lines).toEqual([]);
    expect(f.skipped).toHaveLength(1);
  });
  it('skutečnost: uhrazeno se skutečnou částkou; faktura s datem do dneška je skutečná', () => {
    expect(one(doc([pay({ paidDate: '2026-12-08', paidAmount: 900 })]))).toMatchObject({ isPaid: true, isActual: true, paidDate: '2026-12-08', amountNetCzk: 900, amountGrossCzk: 1089 });
    expect(one(doc([pay({ invoiceDate: '2026-12-09' })])).isActual).toBe(true);
    expect(one(doc([pay({ invoiceDate: '2026-12-10' })])).isActual).toBe(false);
    expect(one(doc([pay({ invoiceDate: undefined })]))).toMatchObject({ isActual: false, isPaid: false, paidDate: undefined });
  });
  it('platba navázaná na úkol bere datumy z harmonogramu', () => {
    const tasks = { 7: { id: 7, title: 'Montáž', start: new Date(2027, 0, 4), finish: new Date(2027, 0, 8) } };
    const l = one(doc([pay({ taskId: 7, taskAnchor: 'finish', taskOffsetDays: 0, taskDueDays: 30 })]), { tasks });
    expect(l).toMatchObject({ issueDate: '2027-01-08', dueDate: '2027-02-07', dueDays: 30 });
  });
});

describe('příjmy — fakturační milníky', () => {
  it('plánovaný milník = prognóza, splatnost = plán + dny', () => {
    expect(one(doc([], [mil()]))).toMatchObject({
      lineKey: '26ZA00064/P/m1', direction: 'prijem', category: 'prognoza', issueDate: '2026-12-15', dueDate: '2026-12-29', dueDays: 14,
      amountNetCzk: 10000, vatCzk: 2100, amountGrossCzk: 12100, vatCode: 'std21', isActual: false, isPaid: false
    });
  });
  it('vyfakturovaný podklad: faktura, částka a datumy z podkladu', () => {
    const inv: InvoiceLike = { number: 'FP1', status: InvoiceStatus.Vyfakturovano, amountNet: 9000, vatRate: 21, currency: 'CZK', issueDate: new Date(2026, 11, 17), dueDate: new Date(2026, 11, 31) };
    expect(one(doc([], [mil({ invoiceNumber: 'FP1' })]), { invoices: [inv] })).toMatchObject({
      category: 'faktura', isActual: true, issueDate: '2026-12-17', dueDate: '2026-12-31', dueDays: 14, amountNetCzk: 9000, amountGrossCzk: 10890, isPaid: false
    });
  });
  it('uhrazený podklad nese datum úhrady', () => {
    const inv: InvoiceLike = { number: 'FP1', status: InvoiceStatus.Uhrazeno, amountNet: 9000, vatRate: 21, currency: 'EUR', issueDate: new Date(2026, 11, 1), dueDate: new Date(2026, 11, 15), paidDate: new Date(2026, 11, 14) };
    expect(one(doc([], [mil({ invoiceNumber: 'FP1' })]), { invoices: [inv] })).toMatchObject({ isPaid: true, paidDate: '2026-12-14', currency: 'EUR', exchangeRate: 25, amountNetCzk: 225000 });
  });
  it('podklad v konceptu ani storno milník nemění — zůstává prognóza', () => {
    const koncept: InvoiceLike = { number: 'FP1', status: InvoiceStatus.Koncept, amountNet: 1, vatRate: 21, currency: 'CZK', dueDate: new Date(2027, 0, 1) };
    const storno: InvoiceLike = { ...koncept, status: InvoiceStatus.Storno };
    expect(one(doc([], [mil({ invoiceNumber: 'FP1' })]), { invoices: [koncept] })).toMatchObject({ category: 'prognoza', amountNetCzk: 10000, dueDate: '2026-12-29' });
    expect(one(doc([], [mil({ invoiceNumber: 'FP1' })]), { invoices: [storno] })).toMatchObject({ category: 'prognoza', amountNetCzk: 10000 });
  });
  it('ruční úhrada milníku, sazba 0 a dobropis (záporná částka)', () => {
    expect(one(doc([], [mil({ paidDate: '2026-12-28' })]))).toMatchObject({ isPaid: true, paidDate: '2026-12-28' });
    expect(one(doc([], [mil({ vatRate: 0 })]))).toMatchObject({ vatCode: 'none', vatCzk: 0, amountGrossCzk: 10000 });
    expect(one(doc([], [mil({ amount: -500 })]))).toMatchObject({ amountNetCzk: -500, vatCzk: -105, amountGrossCzk: -605 });
  });
  it('milník bez data se neposílá a hlásí se', () => {
    const f = buildCfFeed(input(doc([], [mil({ plannedDate: undefined })])));
    expect(f.lines).toEqual([]);
    expect(f.skipped[0]).toContain('Záloha');
  });
  it('splatnost přes přelom roku', () => {
    expect(one(doc([], [mil({ plannedDate: '2026-12-28', dueDays: 30 })]))).toMatchObject({ dueDate: '2027-01-27' });
  });
});

describe('projekt a kontrolní součty', () => {
  it('součty bez DPH a s DPH, počet řádků, verze rozhraní', () => {
    const f = buildCfFeed(input(doc([pay(), pay({ id: 'p2', vat: 'reverse', amount: 500 })], [mil()])));
    expect(f.project).toEqual({
      projectNumber: '26ZA00064', title: '26ZA00064 BVD PECE – Granada', projectName: 'BVD PECE – Granada', customerName: 'BVD', pmName: 'Tonar Jan',
      projectStatus: 'Realizace', isActive: true, lineCount: 3, incomeNetCzk: 10000, incomeGrossCzk: 12100, expenseNetCzk: 1500, expenseGrossCzk: 1710,
      feedVersion: CF_FEED_VERSION
    });
  });
  it('storno nebo smazaný projekt se v CF nezapočítává; bez rozpočtu prázdný', () => {
    expect(buildCfFeed(input(doc([pay()]), { project: { ...project, status: ProjectStatus.Storno } })).project.isActive).toBe(false);
    expect(buildCfFeed(input(doc([pay()]), { deleted: true })).project.isActive).toBe(false);
    const empty = buildCfFeed(input(undefined));
    expect(empty.lines).toEqual([]);
    expect(empty.project).toMatchObject({ lineCount: 0, incomeNetCzk: 0, expenseGrossCzk: 0, isActive: true });
  });
});

describe('rozdíl proti skladu', () => {
  const lines = buildCfFeed(input(doc([pay(), pay({ id: 'p2' })], [mil()]))).lines;
  it('prázdný sklad → vše přidat', () => {
    expect(diffCfFeed(lines, [])).toEqual({ add: lines, update: [], deactivate: [] });
  });
  it('stejný stav → nic; prázdné hodnoty a zaokrouhlení se nepočítají jako změna', () => {
    const stored = lines.map((l) => ({ ...l, paidDate: l.paidDate ?? '', amountNetCzk: l.amountNetCzk + 0.001 }));
    expect(diffCfFeed(lines, stored)).toEqual({ add: [], update: [], deactivate: [] });
  });
  it('změna částky → upravit; zmizelá platba → neaktivní; neaktivní, která se vrátila → upravit', () => {
    const stored = lines.map((l) => (l.sourceId === 'p1' ? { ...l, amountNetCzk: 1 } : l)).concat([{ ...lines[0], lineKey: '26ZA00064/V/old', sourceId: 'old' }]);
    const d = diffCfFeed(lines, stored);
    expect(d.update.map((l) => l.sourceId)).toEqual(['p1']);
    expect(d.deactivate).toEqual(['26ZA00064/V/old']);
    const revived = diffCfFeed(lines, lines.map((l) => (l.sourceId === 'p2' ? { ...l, isActive: false } : l)));
    expect(revived.update.map((l) => l.sourceId)).toEqual(['p2']);
  });
  it('už neaktivní řádek, který v PRMIS není, se nechá být', () => {
    const stored = [...lines, { ...lines[0], lineKey: 'x', isActive: false }];
    expect(diffCfFeed(lines, stored).deactivate).toEqual([]);
  });
});
