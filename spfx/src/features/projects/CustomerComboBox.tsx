/**
 * Výběr zákazníka z partnerů, nebo zápis nového.
 *
 * Fluent ComboBox s volným psaním (`allowFreeform`) po kliknutí do pole seznam
 * neotevře — otevírá ho jen malá šipka vpravo. Lidé kliknou do pole, nic se
 * nestane a mají dojem, že se vybrat nedá. Proto se seznam otevírá i při kliknutí
 * do textu.
 *
 * První položka nabídky „+ Založit nového zákazníka…“ otevře dialog nad rozepsaným
 * formulářem (IČO s ARES, adresa…). Zrušit vrátí zpět beze ztráty rozepsaných údajů;
 * po založení je nový zákazník rovnou vybraný. Nikdo nemusí odbíhat do Partnerů.
 */

import * as React from 'react';
import { ComboBox, IComboBox, IComboBoxOption } from '@fluentui/react/lib/ComboBox';

import { Partner } from '../../core/types';
import { RES } from '../../ui/theme';
import { NewPartnerDialog } from '../budget/NewPartnerDialog';

/** Klíč první položky nabídky — nejde o partnera, ale o příkaz „založit nového“. */
const NEW_CUSTOMER_KEY = '__new_customer__';

export interface CustomerComboBoxProps {
  partners: Partner[];
  /** Text v poli — název zákazníka. */
  name: string;
  required?: boolean;
  /** Vybrán existující partner ze seznamu. */
  onPick: (partner: { id: number; name: string }) => void;
  /** Napsán vlastní text — nový zákazník, který se založí při uložení. */
  onType: (name: string) => void;
  /** Zákazník založený přímo z pole (dialog) — ať si ho formulář přidá do svého seznamu partnerů. */
  onCreated?: (partner: Partner) => void;
}

export const CustomerComboBox: React.FC<CustomerComboBoxProps> = ({ partners, name, required, onPick, onType, onCreated }) => {
  const ref = React.useRef<IComboBox>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  // Co uživatel právě píše: ComboBox ho předá v onChange až po opuštění pole, ale „Založit nového“ se volí dřív.
  const [typing, setTyping] = React.useState<string | undefined>(undefined);
  const options: IComboBoxOption[] = [
    { key: NEW_CUSTOMER_KEY, text: '+ Založit nového zákazníka…', styles: { optionText: { color: RES.blue, fontWeight: 600 } } },
    ...partners.map((p) => ({ key: p.id, text: p.name }))
  ];
  // Napsaný text, který neodpovídá žádnému partnerovi, se nabídne jako název nového zákazníka.
  const written = (typing ?? name).trim();
  const typedNew = written !== '' && !partners.some((p) => p.name.toLocaleLowerCase('cs-CZ') === written.toLocaleLowerCase('cs-CZ'));

  return (
    <div
      onClick={(e) => {
        // Jen klik do textu; šipku si Fluent obsluhuje sám a dvojí přepnutí by seznam hned zavřelo.
        if ((e.target as HTMLElement).tagName === 'INPUT') {
          ref.current?.focus(true);
        }
      }}
    >
      <ComboBox
        componentRef={ref}
        label="Zákazník"
        required={required}
        allowFreeform
        autoComplete="on"
        text={name}
        // Výběr řídí text v poli; položka „Založit nového“ nesmí zůstat vybraná ani se propsat do pole.
        selectedKey={null}
        options={options}
        onInputValueChange={(v) => setTyping(v)}
        onChange={(_, option, __, value) => {
          if (option && option.key === NEW_CUSTOMER_KEY) {
            setDialogOpen(true);
            return;
          }
          setTyping(undefined);
          if (option) {
            onPick({ id: option.key as number, name: option.text });
          } else {
            onType(value ?? '');
          }
        }}
        placeholder="Vyberte, nebo zadejte nového zákazníka"
      />
      {partners.length === 0 && (
        <div style={{ fontSize: 12, marginTop: 4, color: '#605e5c' }}>
          V seznamu partnerů zatím nikdo není. Zvolte v nabídce „Založit nového zákazníka“, nebo sem napište název
          a založí se při uložení.
        </div>
      )}
      {dialogOpen && (
        <NewPartnerDialog
          title="Nový zákazník"
          suggestedName={typedNew ? written : ''}
          initialKinds={{ customer: true, supplier: false, serviceSupplier: false }}
          onClose={() => setDialogOpen(false)}
          onCreated={(p) => {
            setDialogOpen(false);
            setTyping(undefined);
            onCreated?.(p);
            onPick({ id: p.id, name: p.name });
          }}
        />
      )}
    </div>
  );
};
