/**
 * Sdílený kontext aplikace — přihlášený uživatel, nastavení a repozitáře.
 *
 * Komponenty si ho berou přes `useApp()`. Díky tomu nikde neprotéká
 * `WebPartContext` ani PnPjs do UI.
 */

import * as React from 'react';
import type { CfFeedSync } from '../data/cfFeedSync';
import { CurrentUser, Role } from '../core/types';
import { AppSettings, DEFAULT_SETTINGS } from '../core/settings';
import { RepositorySet } from '../data/repositories';

export interface AppContextValue {
  /** Uživatel, jak ho aplikace vidí — při zkoušení role („Zobrazit jako“) má jen zvolené role. */
  user: CurrentUser;
  /** Skutečný přihlášený uživatel (vždy se skutečnými rolemi). */
  realUser: CurrentUser;
  /** Zkoušené role, nebo `undefined` = skutečné role. Jen administrátor. */
  actAs: Role[] | undefined;
  setActAs: (roles: Role[] | undefined) => void;
  settings: AppSettings;
  repos: RepositorySet;
  /** Zdroj dat — `mock` se zobrazuje v hlavičce, aby bylo jasné, že data nejsou ostrá. */
  dataSource: 'sharepoint' | 'mock';
  /** Adresa webu PRM-Finance. Prázdná = finanční moduly nejsou nastavené. */
  financeSiteUrl: string;
  /** Znovu načte nastavení po uložení změn. */
  reloadSettings: () => Promise<void>;
  /** Odesílání do datového skladu CF SELATO (stav, ruční odeslání). V testech a mimo aplikaci chybí. */
  cfSync?: CfFeedSync;
}

const placeholderUser: CurrentUser = {
  id: 0,
  loginName: '',
  displayName: '',
  email: '',
  roles: [],
  isSiteAdmin: false,
  hasFinanceAccess: false
};

const placeholder: AppContextValue = {
  user: placeholderUser,
  realUser: placeholderUser,
  actAs: undefined,
  setActAs: () => undefined,
  settings: DEFAULT_SETTINGS,
  repos: undefined as unknown as RepositorySet,
  dataSource: 'mock',
  financeSiteUrl: '',
  reloadSettings: async () => undefined
};

export const AppContext = React.createContext<AppContextValue>(placeholder);

/** Zkratka pro komponenty. */
export function useApp(): AppContextValue {
  return React.useContext(AppContext);
}
