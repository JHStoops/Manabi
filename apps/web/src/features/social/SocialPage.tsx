import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { FriendsPanel } from './FriendsPanel';
import { FriendsProvider } from './friends';
import Leaderboard from './Leaderboard';
import { NudgesPanel } from './NudgesPanel';
import { PageTitle } from '../../state/pageTitle';

const Columns = styled.div`
  display: grid;
  align-items: start;
  gap: ${({ theme }) => theme.spacing(5)};
  grid-template-columns: minmax(0, 1fr);
  @media (min-width: 1000px) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
`;

const Side = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing(5)};
  min-width: 0;
`;

export default function SocialPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t('area.social')} />
      <h1>{t('area.social')}</h1>
      {/* FR-182 (#367): the board's Follow buttons and the friends list share one list. */}
      <FriendsProvider>
        <Columns>
          <Leaderboard />
          <Side>
            <NudgesPanel />
            <FriendsPanel />
          </Side>
        </Columns>
      </FriendsProvider>
    </>
  );
}
