/**
 * Správa → Instalace a diagnostika → Propojení s CF SELATO.
 * Stav datového skladu (seznamy SEL_CfProjects a SEL_CfLines) a ruční „Znovu odeslat do CF“ — pro jeden projekt nebo všechny
 * (první naplnění skladu po nasazení, oprava po výpadku). Nic nemaže; zmizelé platby jen označí jako neaktivní.
 */

import * as React from 'react';
import { DefaultButton, PrimaryButton } from '@fluentui/react/lib/Button';
import { MessageBar, MessageBarType } from '@fluentui/react/lib/MessageBar';
import { Spinner, SpinnerSize } from '@fluentui/react/lib/Spinner';
import { TextField } from '@fluentui/react/lib/TextField';

import { useApp } from '../../ui/AppContext';
import { RES } from '../../ui/theme';
import { formatDateTime } from '../../core/format';
import { CfPublishResult } from '../../data/cfFeedSync';

interface Overview {
  available: boolean;
  projects: number;
  active: number;
  lastSent?: Date;
}

const why = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export const CfFeedCard: React.FC = () => {
  const { repos, cfSync } = useApp();
  const [overview, setOverview] = React.useState<Overview | undefined>(undefined);
  const [running, setRunning] = React.useState(false);
  const [progress, setProgress] = React.useState<string | undefined>(undefined);
  const [message, setMessage] = React.useState<{ type: MessageBarType; text: React.ReactNode } | undefined>(undefined);
  const [one, setOne] = React.useState('');

  const load = React.useCallback(async (): Promise<void> => {
    const available = await repos.cfFeed.isAvailable();
    if (!available) {
      setOverview({ available, projects: 0, active: 0 });
      return;
    }
    const projects = await repos.cfFeed.listProjects();
    const times = projects.map((p) => (p.modified ? p.modified.getTime() : 0)).filter((t) => t > 0);
    setOverview({
      available,
      projects: projects.length,
      active: projects.filter((p) => p.isActive).length,
      lastSent: times.length > 0 ? new Date(Math.max.apply(null, times)) : undefined
    });
  }, [repos]);

  React.useEffect(() => {
    load().catch((e: unknown) => setMessage({ type: MessageBarType.error, text: why(e) }));
  }, [load]);

  if (!cfSync) {
    return null;
  }

  const summary = (results: CfPublishResult[]): string => {
    const sum = (k: 'added' | 'updated' | 'deactivated'): number => results.reduce((s, r) => s + r[k], 0);
    return `nových řádků ${sum('added')}, změněných ${sum('updated')}, zneaktivněných ${sum('deactivated')}`;
  };

  const runAll = (): void => {
    setRunning(true);
    setMessage(undefined);
    cfSync
      .publishAll((done, total, pn) => setProgress(pn ? `Projekt ${done + 1} z ${total}: ${pn}` : 'Dokončuji…'))
      .then((r) => {
        const skipped = r.ok.reduce((s, x) => s + x.skipped.length, 0);
        setMessage({
          type: r.failed.length > 0 ? MessageBarType.warning : MessageBarType.success,
          text: (
            <>
              Odesláno projektů {r.ok.length}: {summary(r.ok)}.
              {skipped > 0 && <div>Plateb a milníků bez data (do CF nejdou): {skipped}.</div>}
              {r.failed.length > 0 && (
                <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                  {r.failed.map((f) => (
                    <li key={f.projectNumber}>
                      {f.projectNumber}: {f.message}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        });
      })
      .catch((e: unknown) => setMessage({ type: MessageBarType.error, text: why(e) }))
      .then(() => {
        setRunning(false);
        setProgress(undefined);
        return load();
      })
      .catch(() => undefined);
  };

  const runOne = (): void => {
    const pn = one.trim().toUpperCase();
    if (!pn) {
      return;
    }
    setRunning(true);
    setMessage(undefined);
    cfSync
      .publish(pn)
      .then((r) => {
        setMessage({
          type: r.skipped.length > 0 ? MessageBarType.warning : MessageBarType.success,
          text: (
            <>
              Projekt {pn}
              {r.deleted ? ' v PRMIS není — v CF označen jako nezapočítávaný' : ''}: {summary([r])}.
              {r.skipped.length > 0 && (
                <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                  {r.skipped.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              )}
            </>
          )
        });
      })
      .catch((e: unknown) => setMessage({ type: MessageBarType.error, text: why(e) }))
      .then(() => {
        setRunning(false);
        return load();
      })
      .catch(() => undefined);
  };

  return (
    <section style={{ background: RES.white, border: `1px solid ${RES.grayBlue}`, borderRadius: 4, padding: '12px 16px', marginTop: 16 }}>
      <h3 style={{ margin: '0 0 4px', fontSize: 15, color: RES.navy }}>Propojení s CF SELATO</h3>
      <div style={{ fontSize: 13, color: RES.gray, marginBottom: 8 }}>
        Plán plateb dodavatelům a fakturační milníky projektů se po každém uložení samy odesílají do datového skladu, odkud je čte CF SELATO (částky v Kč bez DPH, DPH a s DPH). Ruční
        odeslání je potřeba jen poprvé po nasazení (naplní sklad všemi projekty) nebo po výpadku. Nic nemaže.
      </div>
      {!overview && <Spinner size={SpinnerSize.small} label="Zjišťuji stav skladu…" labelPosition="right" styles={{ root: { justifyContent: 'flex-start' } }} />}
      {overview && !overview.available && (
        <MessageBar messageBarType={MessageBarType.warning} isMultiline>
          Sklad CF na webu zatím není. Spusťte nahoře <strong>Doplnit chybějící části</strong> (založí seznamy „Sklad CF – Projekty“ a „Sklad CF – Platby projektů“) a pak sem.
        </MessageBar>
      )}
      {overview && overview.available && (
        <>
          <div style={{ fontSize: 13, marginBottom: 8 }}>
            Ve skladu je projektů <strong>{overview.projects}</strong> (započítávaných {overview.active})
            {overview.lastSent ? <>, naposledy odesláno {formatDateTime(overview.lastSent)}</> : ''}.
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <PrimaryButton text={running ? 'Odesílám…' : 'Znovu odeslat do CF – všechny projekty'} iconProps={{ iconName: 'CloudUpload' }} disabled={running} onClick={runAll} />
            <TextField label="Jeden projekt" placeholder="např. 26ZA00064" value={one} onChange={(_, v) => setOne(v || '')} disabled={running} styles={{ root: { width: 180 } }} />
            <DefaultButton text="Odeslat projekt" disabled={running || !one.trim()} onClick={runOne} />
          </div>
        </>
      )}
      {running && progress && <Spinner size={SpinnerSize.small} label={progress} labelPosition="right" styles={{ root: { justifyContent: 'flex-start', marginTop: 8 } }} />}
      {message && (
        <MessageBar messageBarType={message.type} isMultiline styles={{ root: { marginTop: 8 } }} onDismiss={() => setMessage(undefined)}>
          {message.text}
        </MessageBar>
      )}
    </section>
  );
};
