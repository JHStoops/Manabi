import { useTranslation } from 'react-i18next';
import { ActivityPanel } from './ActivityPanel';
import { ImportsPanel } from './ImportsPanel';
import { InvitesPanel } from './InvitesPanel';
import { SystemPanel } from './SystemPanel';
import { UsersPanel } from './UsersPanel';
import { BlockedWordsPanel, SupplementaryWordsPanel } from './WordListsPanels';
import { PageTitle } from '../../state/pageTitle';

// Product Spec section 11 (Admin console): users, invites and imports (#23), the word lists (#118),
// and activity and system (#80).
export default function AdminPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t('area.admin')} />
      <h1>{t('area.admin')}</h1>
      <ActivityPanel />
      <UsersPanel />
      <InvitesPanel />
      <ImportsPanel />
      <SupplementaryWordsPanel />
      <BlockedWordsPanel />
      <SystemPanel />
    </>
  );
}
