/**
 * Uživatelské zobrazení sloupců tabulky — čistá logika.
 *
 * Každý si u každé tabulky může přeskládat sloupce, změnit jejich šířku a vypnout ty, které nepotřebuje.
 * Povinné sloupce (číslo dokladu nebo projektu, popis) vypnout nejde. Uložené zobrazení nesmí tabulku
 * nikdy rozbít: nový sloupec se objeví na svém výchozím místě, zaniklý se ignoruje, nesmyslné hodnoty se zahodí.
 */

import { moveColumn, orderColumns } from './columnOrder';

export interface ColumnLayout {
  /** Pořadí klíčů sloupců (i skrytých). Chybí = výchozí pořadí. */
  order?: string[];
  /** Klíče vypnutých sloupců. */
  hidden?: string[];
  /** Šířky v pixelech, které si uživatel nastavil tažením. */
  widths?: Record<string, number>;
}

export const COLUMN_MIN_WIDTH = 40;
export const COLUMN_MAX_WIDTH = 1200;

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((k) => typeof k === 'string');

/** Uložené zobrazení z úložiště prohlížeče: co nedává smysl, zahodí. */
export function normalizeColumnLayout(raw: unknown): ColumnLayout {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const r = raw as Record<string, unknown>;
  const out: ColumnLayout = {};
  if (isStringArray(r.order) && r.order.length > 0) {
    out.order = r.order;
  }
  if (isStringArray(r.hidden) && r.hidden.length > 0) {
    out.hidden = r.hidden;
  }
  if (r.widths && typeof r.widths === 'object') {
    const widths: Record<string, number> = {};
    Object.keys(r.widths as object).forEach((k) => {
      const w = (r.widths as Record<string, unknown>)[k];
      if (typeof w === 'number' && isFinite(w)) {
        widths[k] = clampWidth(w);
      }
    });
    if (Object.keys(widths).length > 0) {
      out.widths = widths;
    }
  }
  return out;
}

export function clampWidth(w: number): number {
  return Math.min(COLUMN_MAX_WIDTH, Math.max(COLUMN_MIN_WIDTH, Math.round(w)));
}

/** Všechny sloupce v pořadí uživatele (i vypnuté) — pro nabídku „Sloupce“. */
export function orderedColumns<T extends { key: string }>(columns: T[], layout: ColumnLayout | undefined): T[] {
  const defaults = columns.map((c) => c.key);
  return orderColumns(columns, layout && layout.order, defaults);
}

/** Je sloupec zapnutý? Povinný je zapnutý vždy. */
export function isColumnVisible(layout: ColumnLayout | undefined, key: string, locked: string[]): boolean {
  return locked.indexOf(key) !== -1 || !layout || !layout.hidden || layout.hidden.indexOf(key) === -1;
}

/** Sloupce, které se v tabulce ukážou: v pořadí uživatele, bez vypnutých (povinné zůstanou vždy). */
export function visibleColumns<T extends { key: string }>(columns: T[], layout: ColumnLayout | undefined, locked: string[]): T[] {
  const all = orderedColumns(columns, layout);
  const shown = all.filter((c) => isColumnVisible(layout, c.key, locked));
  // Tabulka bez jediného sloupce nedává smysl — kdyby vše bylo vypnuté, ukáže se první.
  return shown.length > 0 ? shown : all.slice(0, 1);
}

/** Zapne nebo vypne sloupec. Povinný sloupec vypnout nejde. */
export function setColumnVisible(layout: ColumnLayout, key: string, visible: boolean, locked: string[]): ColumnLayout {
  if (!visible && locked.indexOf(key) !== -1) {
    return layout;
  }
  const hidden = (layout.hidden || []).filter((k) => k !== key);
  if (!visible) {
    hidden.push(key);
  }
  return { ...layout, hidden: hidden.length > 0 ? hidden : undefined };
}

/** Uloží šířku sloupce (v rozumných mezích). */
export function setColumnWidth(layout: ColumnLayout, key: string, width: number): ColumnLayout {
  return { ...layout, widths: { ...(layout.widths || {}), [key]: clampWidth(width) } };
}

/**
 * Přesune sloupec `key` na místo sloupce `targetKey` (přetažením v záhlaví nebo šipkou v nabídce).
 * Pracuje s celým pořadím včetně vypnutých sloupců, aby se jejich místo neztratilo.
 */
export function moveColumnTo<T extends { key: string }>(columns: T[], layout: ColumnLayout, key: string, targetKey: string): ColumnLayout {
  const order = orderedColumns(columns, layout).map((c) => c.key);
  const from = order.indexOf(key);
  const to = order.indexOf(targetKey);
  if (from === -1 || to === -1 || from === to) {
    return layout;
  }
  return { ...layout, order: moveColumn(order, from, to) };
}

/** Posune sloupec o jedno místo mezi zapnutými sloupci (šipky v nabídce). */
export function shiftColumn<T extends { key: string }>(columns: T[], layout: ColumnLayout, key: string, delta: -1 | 1): ColumnLayout {
  const order = orderedColumns(columns, layout).map((c) => c.key);
  const i = order.indexOf(key);
  const j = i + delta;
  if (i === -1 || j < 0 || j >= order.length) {
    return layout;
  }
  return { ...layout, order: moveColumn(order, i, j) };
}

/** Liší se zobrazení od výchozího? (Rozhoduje, zda nabídnout „Obnovit výchozí“.) */
export function isCustomLayout<T extends { key: string }>(columns: T[], layout: ColumnLayout | undefined): boolean {
  if (!layout) {
    return false;
  }
  const keys = columns.map((c) => c.key);
  const order = orderedColumns(columns, layout).map((c) => c.key);
  const reordered = order.join('|') !== keys.join('|');
  const hidden = (layout.hidden || []).some((k) => keys.indexOf(k) !== -1);
  const sized = Object.keys(layout.widths || {}).some((k) => keys.indexOf(k) !== -1);
  return reordered || hidden || sized;
}
