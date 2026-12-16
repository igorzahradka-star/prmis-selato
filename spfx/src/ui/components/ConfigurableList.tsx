/**
 * Seznam (DetailsList), u kterého si každý uživatel nastaví sloupce po svém:
 * - pořadí přetažením záhlaví nebo šipkami v nabídce „Sloupce“,
 * - šířku tažením za pravý okraj záhlaví,
 * - které sloupce vidí (zaškrtnutím v nabídce). Povinné sloupce — číslo dokladu, projektu, popis — vypnout nejde.
 * Zobrazení se pamatuje v prohlížeči zvlášť pro každého uživatele a každou tabulku.
 */

import * as React from 'react';
import { DetailsList, DetailsListLayoutMode, IColumn, IDetailsListProps } from '@fluentui/react/lib/DetailsList';
import { ActionButton, DefaultButton, IconButton } from '@fluentui/react/lib/Button';
import { Checkbox } from '@fluentui/react/lib/Checkbox';
import { Panel, PanelType } from '@fluentui/react/lib/Panel';
import { Icon } from '@fluentui/react/lib/Icon';

import { useApp } from '../AppContext';
import { RES } from '../theme';
import {
  ColumnLayout,
  COLUMN_MIN_WIDTH,
  isColumnVisible,
  isCustomLayout,
  moveColumnTo,
  normalizeColumnLayout,
  orderedColumns,
  setColumnVisible,
  setColumnWidth,
  shiftColumn,
  visibleColumns
} from '../../core/columnLayout';

const storageKey = (tableId: string, login: string): string => `prm.cols.${tableId}.${login}`;

function loadLayout(tableId: string, login: string, legacyOrderKey?: string): ColumnLayout {
  try {
    const raw = window.localStorage.getItem(storageKey(tableId, login));
    if (raw) {
      return normalizeColumnLayout(JSON.parse(raw));
    }
    // Dřívější uložené pořadí (přehled projektů) se převezme, aby se nikomu neztratilo.
    const legacy = legacyOrderKey ? window.localStorage.getItem(legacyOrderKey) : null;
    return legacy ? normalizeColumnLayout({ order: JSON.parse(legacy) }) : {};
  } catch {
    return {};
  }
}

function saveLayout(tableId: string, login: string, layout: ColumnLayout): void {
  try {
    window.localStorage.setItem(storageKey(tableId, login), JSON.stringify(layout));
  } catch {
    // Bez úložiště se zobrazení jen nezapamatuje.
  }
}

/** Popisek sloupce v nabídce — sloupce bez nadpisu (tlačítka) se jmenují podle aria popisku. */
const columnLabel = (c: IColumn): string => c.name || c.ariaLabel || 'Akce (tlačítka)';

export interface ConfigurableListProps extends IDetailsListProps {
  /** Stálý identifikátor tabulky — pod ním se pamatuje zobrazení (např. „orders“). */
  tableId: string;
  /** Klíče povinných sloupců, které nejde vypnout (číslo, popis). */
  lockedColumns?: string[];
  /** Klíč dřívějšího uloženého pořadí sloupců (jen přehled projektů). */
  legacyOrderKey?: string;
  /** Další ovládací prvky do lišty nad tabulkou (vlevo od tlačítka Sloupce). */
  toolbar?: React.ReactNode;
}

export const ConfigurableList: React.FC<ConfigurableListProps> = (props) => {
  // Režim rozložení určuje seznam sám (pevné sloupce), proto se předaný zahodí.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { tableId, lockedColumns, legacyOrderKey, toolbar, columns: rawColumns, layoutMode: _ignored, ...rest } = props;
  const { user } = useApp();
  const login = user.loginName || 'anon';
  const locked = lockedColumns || [];
  const all = rawColumns || [];
  const [layout, setLayout] = React.useState<ColumnLayout>(() => loadLayout(tableId, login, legacyOrderKey));
  const [panel, setPanel] = React.useState(false);

  const update = (next: ColumnLayout): void => {
    setLayout(next);
    saveLayout(tableId, login, next);
  };

  // Po „Obnovit výchozí“ se seznam vykreslí znovu, aby zapomněl šířky, které si pamatuje sám.
  const [version, setVersion] = React.useState(0);
  const widths = layout.widths || {};
  // Pevné sloupce: sloupec s nejvyšší šířkou ji má, sloupce bez ní (název, předmět) se roztáhnou do zbylého místa.
  // Uložená šířka platí přesně; nejmenší šířka jde pod ni, aby sloupec šel zase zúžit.
  const shown = visibleColumns(all, layout, locked).map((c): IColumn => {
    const w = widths[c.key];
    const base: IColumn = { ...c, isResizable: true, flexGrow: c.maxWidth ? undefined : c.flexGrow || 1 };
    return w === undefined ? base : { ...base, flexGrow: undefined, minWidth: COLUMN_MIN_WIDTH, maxWidth: w, calculatedWidth: w };
  });

  const ordered = orderedColumns(all, layout);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap', minHeight: 28 }}>
        {toolbar}
        <ActionButton
          iconProps={{ iconName: 'TripleColumnEdit' }}
          text={isCustomLayout(all, layout) ? 'Sloupce (vlastní)' : 'Sloupce'}
          title="Vybrat, seřadit a nastavit sloupce tabulky"
          styles={{ root: { height: 28, fontSize: 12 } }}
          onClick={() => setPanel(true)}
        />
      </div>
      <DetailsList
        {...rest}
        key={version}
        columns={shown}
        layoutMode={DetailsListLayoutMode.fixedColumns}
        onColumnResize={(column?: IColumn, newWidth?: number) => {
          if (column && newWidth !== undefined) {
            update(setColumnWidth(layout, column.key, newWidth));
          }
        }}
        columnReorderOptions={{
          onColumnDrop: ({ draggedIndex, targetIndex }) => {
            const dragged = shown[draggedIndex];
            const target = shown[targetIndex];
            if (dragged && target) {
              update(moveColumnTo(all, layout, dragged.key, target.key));
            }
          }
        }}
      />
      <Panel
        isOpen={panel}
        onDismiss={() => setPanel(false)}
        type={PanelType.smallFixedFar}
        headerText="Sloupce tabulky"
        closeButtonAriaLabel="Zavřít"
        isLightDismiss
      >
        <p style={{ fontSize: 12, color: RES.gray, marginTop: 4 }}>
          Zaškrtněte sloupce, které chcete vidět, a šipkami změňte jejich pořadí. Pořadí jde měnit i přetažením záhlaví, šířku tažením za jeho pravý okraj.
          Sloupce se zámkem jsou povinné. Nastavení platí jen pro vás a tento prohlížeč.
        </p>
        <div role="list">
          {ordered.map((c, i) => {
            const isLocked = locked.indexOf(c.key) !== -1;
            return (
              <div key={c.key} role="listitem" style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '2px 0', borderBottom: `1px solid ${RES.background}` }}>
                <Checkbox
                  label={columnLabel(c)}
                  checked={isColumnVisible(layout, c.key, locked)}
                  disabled={isLocked}
                  onChange={(_, checked) => update(setColumnVisible(layout, c.key, !!checked, locked))}
                  styles={{ root: { flex: 1, minWidth: 0 } }}
                />
                {isLocked && <Icon iconName="Lock" title="Povinný sloupec — nejde vypnout" style={{ color: RES.gray, fontSize: 12 }} />}
                {widths[c.key] !== undefined && <span style={{ fontSize: 11, color: RES.gray }} title="Vlastní šířka">{widths[c.key]} px</span>}
                <IconButton iconProps={{ iconName: 'ChevronUp' }} title="Posunout doleva" ariaLabel={`Posunout ${columnLabel(c)} doleva`} disabled={i === 0} onClick={() => update(shiftColumn(all, layout, c.key, -1))} />
                <IconButton iconProps={{ iconName: 'ChevronDown' }} title="Posunout doprava" ariaLabel={`Posunout ${columnLabel(c)} doprava`} disabled={i === ordered.length - 1} onClick={() => update(shiftColumn(all, layout, c.key, 1))} />
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 16 }}>
          <DefaultButton text="Obnovit výchozí zobrazení" disabled={!isCustomLayout(all, layout)} onClick={() => {
              update({});
              setVersion((v) => v + 1);
            }} />
        </div>
      </Panel>
    </div>
  );
};
