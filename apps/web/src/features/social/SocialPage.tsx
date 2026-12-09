import { useTranslation } from 'react-i18next';
import { FriendsPanel } from './FriendsPanel';
import { FriendsProvider } from './friends';
import Leaderboard from './Leaderboard';
import { NudgesPanel } from './NudgesPanel';

export default function SocialPage() {
  const { t } = useTranslation();
  return (
    <>
      <h1>{t('area.social')}</h1>
      <NudgesPanel />
      {/* FR-182 (#367): the board's Follow buttons and the friends list share one list. */}
      <FriendsProvider>
        <Leaderboard />
        <FriendsPanel />
      </FriendsProvider>
    </>
  );
}
