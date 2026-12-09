/**
 * Upozornění, když se změny projektu nepodařilo odeslat do CF SELATO. Uložení v PRMIS proběhlo — jen CF má starší data.
 * „Zkusit znovu“ odešle projekt hned; trvalé chyby řeší správce v Instalaci a diagnostice.
 */

import * as React from 'react';
import { MessageBar, MessageBarType } from '@fluentui/react/lib/MessageBar';
import { MessageBarButton } from '@fluentui/react/lib/Button';

import { useApp } from '../AppContext';
import { CfSyncStatus } from '../../data/cfFeedSync';

export const CfSyncNotice: React.FC = () => {
  const { cfSync } = useApp();
  const [status, setStatus] = React.useState<CfSyncStatus | undefined>(cfSync ? cfSync.getStatus() : undefined);
  const [hidden, setHidden] = React.useState<Date | undefined>(undefined);

  React.useEffect(() => (cfSync ? cfSync.subscribe(setStatus) : undefined), [cfSync]);

  const err = status && status.lastError;
  if (!cfSync || !err || (hidden && hidden.getTime() === err.at.getTime())) {
    return null;
  }
  return (
    <MessageBar
      messageBarType={MessageBarType.warning}
      isMultiline
      onDismiss={() => setHidden(err.at)}
      dismissButtonAriaLabel="Zavřít"
      actions={
        <MessageBarButton onClick={() => cfSync.publish(err.projectNumber).catch(() => undefined)} disabled={status.pending > 0}>
          Zkusit znovu
        </MessageBarButton>
      }
      styles={{ root: { marginBottom: 12 } }}
    >
      <strong>Změny projektu {err.projectNumber} se nepodařilo odeslat do CF SELATO.</strong> V PRMIS je vše uložené, jen CF má zatím starší data. {err.message}
    </MessageBar>
  );
};
