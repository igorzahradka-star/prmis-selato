/**
 * Odesílání do datového skladu CF SELATO (krok B3, rozhraní docs/ROZHRANI_CF_SELATO.md).
 *
 * Po každém uložení, které mění plán plateb, milníky, podklad pro fakturaci, harmonogram nebo údaje projektu, se projekt
 * **automaticky** přepočítá a do skladu se zapíšou jen rozdíly (rozhodnutí Igora 9. 12. 2026). Zápis běží až po krátké
 * pauze (průběžné ukládání rozpočtu by jinak psalo do skladu při každém úhozu) a **nikdy neshodí uložení v PRMIS** —
 * chyba se jen ohlásí (lišta v aplikaci) a jde zopakovat v Instalaci a diagnostice („Znovu odeslat do CF“).
 *
 * Napojení je v datové vrstvě (`withCfFeedSync` obalí repozitáře), takže ho nemusí řešit žádná obrazovka.
 */

import { CfFeed, CfFeedProject, buildCfFeed, diffCfFeed, CF_FEED_VERSION } from '../core/cfFeed';
import { effectiveRates } from '../core/currency';
import { fallbackRatesOf } from '../core/settings';
import { indexTasks } from '../core/scheduleLinks';
import { RepositorySet } from './repositories';

export interface CfPublishResult {
  projectNumber: string;
  /** Sklad na webu není (před Instalací schématu 38) — nic se neodeslalo, nejde o chybu. */
  notInstalled?: boolean;
  /** Projekt v PRMIS už není → v CF označen jako nezapočítávaný. */
  deleted?: boolean;
  added: number;
  updated: number;
  deactivated: number;
  /** Platby a milníky bez data (do CF se neposlaly). */
  skipped: string[];
}

export interface CfSyncStatus {
  /** Kolik projektů čeká na odeslání. */
  pending: number;
  lastOk?: { projectNumber: string; at: Date };
  /** Poslední chyba; po úspěšném odeslání téhož projektu zmizí. */
  lastError?: { projectNumber: string; message: string; at: Date };
}

type Listener = (status: CfSyncStatus) => void;

export interface CfFeedSyncOptions {
  /** Pauza před odesláním po poslední změně (ms). */
  delayMs?: number;
  today?: () => Date;
}

const why = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export class CfFeedSync {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly running = new Map<string, Promise<CfPublishResult | undefined>>();
  private readonly listeners: Listener[] = [];
  private status: CfSyncStatus = { pending: 0 };
  private installed: boolean | undefined;
  private readonly delayMs: number;
  private readonly today: () => Date;

  /** `repos` = **neobalené** repozitáře (aby odesílání samo nespouštělo další odesílání). */
  public constructor(private readonly repos: RepositorySet, options: CfFeedSyncOptions = {}) {
    this.delayMs = options.delayMs ?? 4000;
    this.today = options.today ?? ((): Date => new Date());
  }

  public getStatus(): CfSyncStatus {
    return this.status;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    return () => {
      const i = this.listeners.indexOf(listener);
      if (i >= 0) {
        this.listeners.splice(i, 1);
      }
    };
  }

  /** Naplánuje odeslání projektu po pauze; další změna v pauze ho odloží. */
  public schedule(projectNumber: string): void {
    if (!projectNumber) {
      return;
    }
    const old = this.timers.get(projectNumber);
    if (old) {
      clearTimeout(old);
    }
    this.timers.set(
      projectNumber,
      setTimeout(() => {
        this.timers.delete(projectNumber);
        this.publish(projectNumber).catch(() => undefined);
      }, this.delayMs)
    );
    this.update({});
  }

  /** Odešle hned všechno, co čeká (testy, odchod ze stránky). */
  public async flush(): Promise<void> {
    const waiting = Array.from(this.timers.keys());
    waiting.forEach((pn) => {
      clearTimeout(this.timers.get(pn) as ReturnType<typeof setTimeout>);
      this.timers.delete(pn);
    });
    await Promise.all(waiting.map((pn) => this.publish(pn).catch(() => undefined)));
    await Promise.all(Array.from(this.running.values()).map((p) => p.catch(() => undefined)));
  }

  /**
   * Odešle projekt hned. Chybu zapíše do stavu a **vyhodí** (volající z diagnostiky ji ukáže); automatické odesílání ji spolkne.
   * Souběžná odeslání téhož projektu se řadí za sebe.
   */
  public async publish(projectNumber: string): Promise<CfPublishResult> {
    const before = this.running.get(projectNumber);
    const job = (async (): Promise<CfPublishResult> => {
      if (before) {
        await before.catch(() => undefined);
      }
      return this.publishNow(projectNumber);
    })();
    const tracked = job.then(
      (r) => r,
      () => undefined
    );
    this.running.set(projectNumber, tracked);
    this.update({});
    try {
      const result = await job;
      const lastError = this.status.lastError && this.status.lastError.projectNumber === projectNumber ? undefined : this.status.lastError;
      this.update(result.notInstalled ? {} : { lastOk: { projectNumber, at: new Date() }, lastError });
      return result;
    } catch (error) {
      this.update({ lastError: { projectNumber, message: why(error), at: new Date() } });
      throw error;
    } finally {
      if (this.running.get(projectNumber) === tracked) {
        this.running.delete(projectNumber);
      }
      this.update({});
    }
  }

  /** Odešle všechny projekty PRMIS (první naplnění skladu, oprava po výpadku). Chyba jednoho nezastaví ostatní. */
  public async publishAll(onProgress?: (done: number, total: number, projectNumber: string) => void): Promise<{ ok: CfPublishResult[]; failed: { projectNumber: string; message: string }[] }> {
    const projects = await this.repos.projects.list();
    const numbers = projects.map((p) => p.projectNumber);
    const ok: CfPublishResult[] = [];
    const failed: { projectNumber: string; message: string }[] = [];
    for (let i = 0; i < numbers.length; i++) {
      onProgress?.(i, numbers.length, numbers[i]);
      try {
        ok.push(await this.publish(numbers[i]));
      } catch (error) {
        failed.push({ projectNumber: numbers[i], message: why(error) });
      }
    }
    onProgress?.(numbers.length, numbers.length, '');
    return { ok, failed };
  }

  private async publishNow(projectNumber: string): Promise<CfPublishResult> {
    const empty: CfPublishResult = { projectNumber, added: 0, updated: 0, deactivated: 0, skipped: [] };
    if (this.installed !== true) {
      this.installed = await this.repos.cfFeed.isAvailable();
      if (!this.installed) {
        this.installed = undefined; // zkusit znovu příště (Instalace mohla mezitím proběhnout)
        return { ...empty, notInstalled: true };
      }
    }
    const project = await this.repos.projects.getByNumber(projectNumber);
    const stored = await this.repos.cfFeed.listLines(projectNumber);
    let feed: CfFeed;
    if (!project) {
      // Projekt v PRMIS zmizel (smazán): v CF ho přestat započítávat, řádky označit jako neaktivní.
      const known = (await this.repos.cfFeed.listProjects()).filter((p) => p.projectNumber === projectNumber)[0];
      if (!known && stored.length === 0) {
        return { ...empty, deleted: true };
      }
      const row: CfFeedProject = {
        projectNumber,
        title: known ? known.title : projectNumber,
        projectName: known ? known.projectName : '',
        customerName: known ? known.customerName : '',
        pmName: known ? known.pmName : '',
        projectStatus: 'Smazán',
        isActive: false,
        lineCount: 0,
        incomeNetCzk: 0,
        incomeGrossCzk: 0,
        expenseNetCzk: 0,
        expenseGrossCzk: 0,
        feedVersion: CF_FEED_VERSION
      };
      feed = { project: row, lines: [], skipped: [] };
    } else {
      const [budget, invoices, tasks, storedRates, settings] = await Promise.all([
        this.repos.budgets.get(projectNumber),
        this.repos.invoices.list({ projectNumber }),
        this.repos.tasks.listByProject(projectNumber).catch(() => []),
        this.repos.rates.getLatest(),
        this.repos.settings.get()
      ]);
      feed = buildCfFeed({
        project,
        doc: budget ? budget.doc : undefined,
        invoices: invoices.map((i) => ({ number: i.number, status: i.status, amountNet: i.amountNet, vatRate: i.vatRate, currency: i.currency, issueDate: i.issueDate, dueDate: i.dueDate, paidDate: i.paidDate })),
        rates: effectiveRates(storedRates, fallbackRatesOf(settings.approvals)),
        tasks: indexTasks(tasks.map((t) => ({ id: t.id, title: t.title, wbs: t.wbs, start: t.startDate ?? t.finishDate, finish: t.finishDate ?? t.startDate, critical: t.isCritical }))),
        today: this.today()
      });
    }
    const diff = diffCfFeed(feed.lines, stored);
    await this.repos.cfFeed.write(feed.project, diff);
    return { projectNumber, deleted: !project, added: diff.add.length, updated: diff.update.length, deactivated: diff.deactivate.length, skipped: feed.skipped };
  }

  private update(patch: Partial<CfSyncStatus>): void {
    this.status = { ...this.status, ...patch, pending: this.timers.size + this.running.size };
    this.listeners.slice().forEach((l) => l(this.status));
  }
}

// --- napojení na repozitáře ---------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Hook = (result: any, args: any[]) => string | undefined;

/** Obalí repozitář: po úspěšném volání vybraných metod nahlásí číslo dotčeného projektu. Ostatní metody beze změny. */
function hooked<T extends object>(target: T, hooks: Partial<Record<keyof T, Hook>>, changed: (projectNumber: string) => void): T {
  return new Proxy(target, {
    get(t, prop) {
      const value = Reflect.get(t, prop, t);
      if (typeof value !== 'function') {
        return value;
      }
      const bound = value.bind(t);
      const hook = hooks[prop as keyof T];
      if (!hook) {
        return bound;
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return async (...args: any[]) => {
        const result = await bound(...args);
        try {
          const pn = hook(result, args);
          if (pn) {
            changed(pn);
          }
        } catch {
          // odeslání do CF nesmí nikdy shodit uložení
        }
        return result;
      };
    }
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fromResult: Hook = (r: any) => (r && typeof r.projectNumber === 'string' ? r.projectNumber : undefined);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fromFirstArg: Hook = (_r: any, args: any[]) => (typeof args[0] === 'string' ? args[0] : undefined);

/** Repozitáře, které po každé změně plánu plateb, milníků, podkladů, harmonogramu nebo projektu naplánují odeslání do CF. */
export function withCfFeedSync(repos: RepositorySet, sync: CfFeedSync): RepositorySet {
  const changed = (pn: string): void => sync.schedule(pn);
  return {
    ...repos,
    budgets: hooked(repos.budgets, { create: fromFirstArg, save: fromResult }, changed),
    invoices: hooked(
      repos.invoices,
      {
        create: fromResult,
        update: fromResult,
        submit: fromResult,
        handOver: fromResult,
        returnToDraft: fromResult,
        markInvoiced: fromResult,
        markPaid: fromResult,
        cancel: fromResult,
        resend: fromResult
      },
      changed
    ),
    projects: hooked(
      repos.projects,
      {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        create: (r: any) => (r && r.project ? r.project.projectNumber : undefined),
        update: fromFirstArg,
        updateStatus: fromFirstArg,
        remove: fromFirstArg,
        ensureOverheadProject: fromResult,
        ensureServiceProject: fromResult
      },
      changed
    ),
    tasks: hooked(repos.tasks, { create: fromFirstArg, update: fromResult, refreshNextDeadline: fromFirstArg }, changed)
  };
}
