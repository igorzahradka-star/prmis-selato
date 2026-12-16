import {
  clampWidth,
  isColumnVisible,
  isCustomLayout,
  moveColumnTo,
  normalizeColumnLayout,
  orderedColumns,
  setColumnVisible,
  setColumnWidth,
  shiftColumn,
  visibleColumns
} from './columnLayout';

const cols = ['number', 'title', 'pm', 'price', 'status'].map((key) => ({ key }));
const keys = (c: { key: string }[]): string[] => c.map((x) => x.key);
const locked = ['number', 'title'];

describe('columnLayout', () => {
  it('bez uloženého zobrazení ukáže vše ve výchozím pořadí', () => {
    expect(keys(visibleColumns(cols, undefined, locked))).toEqual(['number', 'title', 'pm', 'price', 'status']);
    expect(isCustomLayout(cols, undefined)).toBe(false);
    expect(isCustomLayout(cols, {})).toBe(false);
  });

  it('vypnutý sloupec zmizí, povinný vypnout nejde', () => {
    let l = setColumnVisible({}, 'pm', false, locked);
    l = setColumnVisible(l, 'number', false, locked);
    expect(keys(visibleColumns(cols, l, locked))).toEqual(['number', 'title', 'price', 'status']);
    expect(isColumnVisible(l, 'number', locked)).toBe(true);
    expect(isCustomLayout(cols, l)).toBe(true);
    l = setColumnVisible(l, 'pm', true, locked);
    expect(l.hidden).toBeUndefined();
    expect(isCustomLayout(cols, l)).toBe(false);
  });

  it('povinný sloupec se ukáže, i když ho staré uložení vypnulo', () => {
    expect(keys(visibleColumns(cols, { hidden: ['title'] }, locked))).toContain('title');
  });

  it('když je vypnuto úplně vše, zůstane první sloupec', () => {
    expect(keys(visibleColumns(cols, { hidden: keys(cols) }, []))).toEqual(['number']);
  });

  it('přesun přes skryté sloupce zachová jejich místo', () => {
    const l = moveColumnTo(cols, { hidden: ['pm'] }, 'status', 'title');
    expect(keys(orderedColumns(cols, l))).toEqual(['number', 'status', 'title', 'pm', 'price']);
    expect(keys(visibleColumns(cols, l, locked))).toEqual(['number', 'status', 'title', 'price']);
  });

  it('šipky posouvají o jedno místo a na kraji nic nedělají', () => {
    const l = shiftColumn(cols, {}, 'pm', -1);
    expect(keys(orderedColumns(cols, l))).toEqual(['number', 'pm', 'title', 'price', 'status']);
    expect(shiftColumn(cols, {}, 'number', -1)).toEqual({});
    expect(shiftColumn(cols, {}, 'status', 1)).toEqual({});
  });

  it('nový sloupec se objeví na výchozím místě, zaniklý se ignoruje', () => {
    const more = [...cols.slice(0, 3), { key: 'cost' }, ...cols.slice(3)];
    const l = { order: ['status', 'number', 'title', 'pm', 'price', 'gone'] };
    expect(keys(orderedColumns(more, l))).toEqual(['status', 'number', 'title', 'pm', 'cost', 'price']);
  });

  it('šířka se drží v mezích', () => {
    expect(setColumnWidth({}, 'pm', 5).widths).toEqual({ pm: 40 });
    expect(setColumnWidth({}, 'pm', 99999).widths).toEqual({ pm: 1200 });
    expect(clampWidth(150.6)).toBe(151);
    expect(isCustomLayout(cols, { widths: { pm: 200 } })).toBe(true);
    expect(isCustomLayout(cols, { widths: { gone: 200 } })).toBe(false);
  });

  it('poškozené uložení se zahodí', () => {
    expect(normalizeColumnLayout(null)).toEqual({});
    expect(normalizeColumnLayout('x')).toEqual({});
    expect(normalizeColumnLayout({ order: [1, 2], hidden: 'pm', widths: { pm: 'x', price: 3000, cost: 120 } })).toEqual({ widths: { price: 1200, cost: 120 } });
    expect(normalizeColumnLayout({ order: ['a'], hidden: ['b'] })).toEqual({ order: ['a'], hidden: ['b'] });
  });
});
