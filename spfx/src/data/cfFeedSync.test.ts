import { createMockRepositories } from './mock/mockRepositories';
import { MockCfFeedRepository } from './mock/mockCfFeedRepository';
import { CfFeedSync, withCfFeedSync } from './cfFeedSync';
import { RepositorySet } from './repositories';
import { BudgetDoc, emptyBudget, newItem, newPayment, newMilestone } from '../core/budget';
import { CurrentUser } from '../core/types';
import { MOCK_USER } from './mock/mockData';

jest.setTimeout(30000);

const igor = { ...MOCK_USER } as CurrentUser;
const TOTALS = { totalCost: 100, totalSale: 120 };
const PN = '25003';

const plan = (): BudgetDoc => {
  const d = emptyBudget(['Materiál']);
  const item = { ...newItem(d.groups[0]), id: 'i1', description: 'Rozvaděč', unitCost: 100, category: 'Materiál' };
  return {
    ...d,
    items: [item],
    payments: [
      { ...newPayment('i1', 'Rozvaděč – záloha', 'CZK'), id: 'p1', amount: 1000, vat: 'dph21', dueDate: '2027-01-15' },
      { ...newPayment(undefined, 'Bez data', 'CZK'), id: 'p2', amount: 50, vat: 'dph21' }
    ],
    income: [{ ...newMilestone('CZK'), id: 'm1', description: 'Záloha 30 %', amount: 10000, vatRate: 21, dueDays: 14, plannedDate: '2027-01-04' }]
  };
};

const setup = (delayMs: number = 10): { raw: RepositorySet; feed: MockCfFeedRepository; sync: CfFeedSync; repos: RepositorySet } => {
  const raw = createMockRepositories();
  const feed = raw.cfFeed as MockCfFeedRepository;
  const sync = new CfFeedSync(raw, { delayMs, today: () => new Date(2026, 11, 9) });
  return { raw, feed, sync, repos: withCfFeedSync(raw, sync) };
};

describe('odesílání do skladu CF SELATO', () => {
  it('uložení rozpočtu samo odešle projekt: řádky s DPH a řádek projektu se součty', async () => {
    const { feed, sync, repos } = setup();
    await repos.budgets.create(PN, plan(), TOTALS, igor);
    await sync.flush();
    const lines = await feed.listLines(PN);
    expect(lines.map((l) => l.lineKey).sort()).toEqual([`${PN}/P/m1`, `${PN}/V/p1`]);
    expect(lines.filter((l) => l.sourceId === 'p1')[0]).toMatchObject({ category: 'material', amountNetCzk: 1000, vatCzk: 210, amountGrossCzk: 1210 });
    const project = (await feed.listProjects())[0];
    expect(project).toMatchObject({ projectNumber: PN, isActive: true, lineCount: 2, incomeGrossCzk: 12100, expenseGrossCzk: 1210, feedVersion: 1 });
    expect(sync.getStatus()).toMatchObject({ pending: 0, lastOk: { projectNumber: PN } });
  });

  it('změna platby se zapíše jako úprava, smazaná platba jako neaktivní — nic se nemaže', async () => {
    const { feed, sync, repos } = setup();
    const rec = await repos.budgets.create(PN, plan(), TOTALS, igor);
    await sync.flush();
    const changed = plan();
    changed.payments = [{ ...(changed.payments ?? [])[0], amount: 2000 }];
    changed.income = [];
    await repos.budgets.save(rec.id, changed, TOTALS, igor);
    await sync.flush();
    const lines = await feed.listLines(PN);
    expect(lines).toHaveLength(2);
    expect(lines.filter((l) => l.sourceId === 'p1')[0]).toMatchObject({ amountNetCzk: 2000, isActive: true });
    expect(lines.filter((l) => l.sourceId === 'm1')[0].isActive).toBe(false);
    expect((await feed.listProjects())[0]).toMatchObject({ lineCount: 1, incomeNetCzk: 0 });
  });

  it('opakované uložení v pauze se odešle jednou (poslední stav)', async () => {
    const { feed, sync, repos } = setup(60000);
    const write = jest.spyOn(feed, 'write');
    const rec = await repos.budgets.create(PN, plan(), TOTALS, igor);
    await repos.budgets.save(rec.id, plan(), TOTALS, igor);
    await repos.budgets.save(rec.id, plan(), TOTALS, igor);
    expect(sync.getStatus().pending).toBe(1);
    await sync.flush();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('výpadek skladu neshodí uložení v PRMIS; chyba se ohlásí a po úspěchu zmizí', async () => {
    const { feed, sync, repos, raw } = setup();
    feed.failWrites = true;
    const rec = await repos.budgets.create(PN, plan(), TOTALS, igor);
    expect(rec.projectNumber).toBe(PN);
    await sync.flush();
    expect((await raw.budgets.get(PN))?.doc.payments).toHaveLength(2);
    expect(sync.getStatus().lastError).toMatchObject({ projectNumber: PN });
    feed.failWrites = false;
    await sync.publish(PN);
    expect(sync.getStatus().lastError).toBeUndefined();
    expect(await feed.listLines(PN)).toHaveLength(2);
  });

  it('před Instalací (sklad není) se nic neodesílá a nejde o chybu', async () => {
    const { feed, sync } = setup();
    feed.available = false;
    const r = await sync.publish(PN);
    expect(r.notInstalled).toBe(true);
    expect(sync.getStatus().lastError).toBeUndefined();
  });

  it('smazaný projekt: v CF nezapočítávaný, řádky neaktivní', async () => {
    const { feed, sync, repos, raw } = setup();
    await repos.budgets.create(PN, plan(), TOTALS, igor);
    await sync.flush();
    jest.spyOn(raw.projects, 'getByNumber').mockResolvedValue(undefined);
    const r = await sync.publish(PN);
    expect(r).toMatchObject({ deleted: true, deactivated: 2 });
    expect((await feed.listProjects())[0]).toMatchObject({ isActive: false, projectStatus: 'Smazán', lineCount: 0 });
    expect((await feed.listLines(PN)).every((l) => !l.isActive)).toBe(true);
  });

  it('odeslat všechny projekty naplní sklad celou evidencí', async () => {
    const { feed, sync, raw } = setup();
    const all = await raw.projects.list();
    const r = await sync.publishAll();
    expect(r.failed).toEqual([]);
    expect(r.ok).toHaveLength(all.length);
    expect((await feed.listProjects()).length).toBe(all.length);
  });

  it('změna projektu a harmonogramu také spustí odeslání', async () => {
    const { sync, repos } = setup();
    const schedule = jest.spyOn(sync, 'schedule');
    const p = await repos.projects.getByNumber(PN);
    await repos.projects.update(PN, { title: p?.title } as never).catch(() => undefined);
    await repos.tasks.refreshNextDeadline(PN);
    expect(schedule).toHaveBeenCalledWith(PN);
    await sync.flush();
  });
});
