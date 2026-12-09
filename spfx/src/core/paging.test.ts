import { DEFAULT_PROJECTS_PAGE_SIZE, PAGE_SIZE_ALL, effectivePageSize, normalizePageSize, pageSizeChoices, pageSlice } from './paging';

const items = Array.from({ length: 20 }, (_, i) => i + 1);

describe('pageSlice', () => {
  it('první stránka má nejvýš 9 položek', () => {
    const p = pageSlice(items, 0, 9);
    expect(p.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(p).toMatchObject({ page: 0, pageCount: 3, from: 1, to: 9, total: 20 });
  });
  it('poslední stránka je neúplná', () => {
    expect(pageSlice(items, 2, 9)).toMatchObject({ items: [19, 20], from: 19, to: 20 });
  });
  it('stránka mimo rozsah se posune na nejbližší platnou', () => {
    expect(pageSlice(items, 7, 9).page).toBe(2);
    expect(pageSlice(items, -3, 9).page).toBe(0);
    expect(pageSlice([1, 2], 4, 9)).toMatchObject({ items: [1, 2], page: 0, pageCount: 1 });
  });
  it('prázdný seznam', () => {
    expect(pageSlice([], 0, 9)).toEqual({ items: [], page: 0, pageCount: 1, from: 0, to: 0, total: 0 });
  });
  it('přesně plná stránka nemá prázdnou další', () => {
    expect(pageSlice(items.slice(0, 9), 0, 9).pageCount).toBe(1);
  });
});

describe('stránka „vše“', () => {
  it('ukáže všechny položky na jedné stránce', () => {
    expect(pageSlice(items, 0, PAGE_SIZE_ALL)).toMatchObject({ page: 0, pageCount: 1, from: 1, to: 20, total: 20 });
    expect(pageSlice(items, 3, PAGE_SIZE_ALL).items.length).toBe(20);
    expect(pageSlice([], 0, PAGE_SIZE_ALL)).toMatchObject({ items: [], pageCount: 1, from: 0, to: 0 });
  });
});

describe('počet projektů na stránku', () => {
  it('z Nastavení: platné číslo 5–200, jinak výchozích 20', () => {
    expect(normalizePageSize(30)).toBe(30);
    expect(normalizePageSize(undefined)).toBe(DEFAULT_PROJECTS_PAGE_SIZE);
    expect(DEFAULT_PROJECTS_PAGE_SIZE).toBe(20);
    expect(normalizePageSize(2)).toBe(20);
    expect(normalizePageSize(500)).toBe(20);
    expect(normalizePageSize(12.5)).toBe(20);
    expect(normalizePageSize('15')).toBe(20);
  });
  it('volba uživatele má přednost, neplatná volba = Nastavení', () => {
    expect(effectivePageSize(undefined, 20)).toBe(20);
    expect(effectivePageSize(50, 20)).toBe(50);
    expect(effectivePageSize(PAGE_SIZE_ALL, 20)).toBe(PAGE_SIZE_ALL);
    expect(effectivePageSize(30, 30)).toBe(30);
    expect(effectivePageSize(37, 20)).toBe(20);
    expect(effectivePageSize('vše', 20)).toBe(20);
  });
  it('nabídka: 10, 20, 50 a vše, plus hodnota z Nastavení', () => {
    expect(pageSizeChoices(20)).toEqual([10, 20, 50, PAGE_SIZE_ALL]);
    expect(pageSizeChoices(30)).toEqual([10, 20, 30, 50, PAGE_SIZE_ALL]);
    expect(pageSizeChoices(100)).toEqual([10, 20, 50, 100, PAGE_SIZE_ALL]);
  });
});
