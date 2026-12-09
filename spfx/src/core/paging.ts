/**
 * Stránkování seznamů (např. přehled projektů ukazuje po stránkách, počet řádků určuje Nastavení a volba uživatele).
 * Čistá logika bez Reactu.
 */

export interface PageSlice<T> {
  /** Položky zobrazené stránky. */
  items: T[];
  /** Číslo stránky od 0, oříznuté do platného rozsahu. */
  page: number;
  /** Počet stránek (prázdný seznam = 1 stránka). */
  pageCount: number;
  /** Pořadí první a poslední zobrazené položky od 1 (u prázdného seznamu 0 a 0). */
  from: number;
  to: number;
  total: number;
}

/** Velikost stránky „vše“: celý seznam na jedné stránce (rolování posuvníkem, bez stránkování). */
export const PAGE_SIZE_ALL = 0;

/** Výchozí počet projektů na stránku v přehledu (když ho Nastavení neurčuje). */
export const DEFAULT_PROJECTS_PAGE_SIZE = 20;

/** Rozsah, který smí administrátor nastavit v Nastavení. */
export const MIN_PAGE_SIZE = 5;
export const MAX_PAGE_SIZE = 200;

/** Volby počtu řádků, ze kterých si vybírá uživatel nad seznamem (0 = vše). */
export const PAGE_SIZE_CHOICES: number[] = [10, 20, 50, PAGE_SIZE_ALL];

/** Je hodnota platný počet na stránku pro Nastavení (celé číslo v povoleném rozsahu)? */
export function isValidPageSize(n: unknown): n is number {
  return typeof n === 'number' && Math.floor(n) === n && n >= MIN_PAGE_SIZE && n <= MAX_PAGE_SIZE;
}

/** Počet z Nastavení; neplatná nebo chybějící hodnota (starší uložené nastavení) = výchozí. */
export function normalizePageSize(n: unknown): number {
  return isValidPageSize(n) ? n : DEFAULT_PROJECTS_PAGE_SIZE;
}

/**
 * Kolik řádků opravdu ukázat: volba uživatele (jedna z `PAGE_SIZE_CHOICES` nebo hodnota z Nastavení),
 * jinak hodnota z Nastavení. `PAGE_SIZE_ALL` = vše.
 */
export function effectivePageSize(userChoice: unknown, settingsSize: unknown): number {
  const fromSettings = normalizePageSize(settingsSize);
  if (typeof userChoice === 'number' && (PAGE_SIZE_CHOICES.indexOf(userChoice) !== -1 || userChoice === fromSettings)) {
    return userChoice;
  }
  return fromSettings;
}

/** Volby pro výběr nad seznamem: pevné volby plus hodnota z Nastavení, když mezi nimi není; seřazené, „vše“ na konci. */
export function pageSizeChoices(settingsSize: unknown): number[] {
  const fromSettings = normalizePageSize(settingsSize);
  const numbers = PAGE_SIZE_CHOICES.filter((n) => n !== PAGE_SIZE_ALL);
  if (numbers.indexOf(fromSettings) === -1) {
    numbers.push(fromSettings);
  }
  return numbers.sort((a, b) => a - b).concat([PAGE_SIZE_ALL]);
}

/**
 * Vybere z položek jednu stránku. Stránka mimo rozsah (např. po zúžení filtru) se posune na nejbližší platnou.
 * Velikost `PAGE_SIZE_ALL` (0 nebo méně) = všechny položky na jedné stránce.
 */
export function pageSlice<T>(items: T[], page: number, size: number): PageSlice<T> {
  const total = items.length;
  const perPage = size <= PAGE_SIZE_ALL ? Math.max(1, total) : Math.max(1, Math.floor(size));
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(Math.max(0, Math.floor(page) || 0), pageCount - 1);
  const start = current * perPage;
  const slice = items.slice(start, start + perPage);
  return {
    items: slice,
    page: current,
    pageCount,
    from: total === 0 ? 0 : start + 1,
    to: start + slice.length,
    total
  };
}
