import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import type { Leaderboard as Board } from '@manabi/core';
import { useApi, useSession } from '../../state/session';
import { panel, wash } from '../../theme';
import { Avatar, Button } from '../../ui';
import { Rows } from '../../ui/Rows';
import { apiErrorMessage } from '../auth/ui';
import { useFriends } from './friends';

const Sheet = styled.section`
  ${({ theme }) => panel(theme)};
  padding: ${({ theme }) => theme.spacing(5)} ${({ theme }) => theme.spacing(4)};
  h2 {
    margin: 0 0 ${({ theme }) => theme.spacing(3)};
  }
  [role='status'] {
    margin: ${({ theme }) => theme.spacing(3)} 0 0;
    &:empty {
      margin: 0;
    }
  }
`;

const Board = styled(Rows.withComponent('ol'))`
  > li {
    padding: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(2)};
  }
  /* On a narrow phone the button alone says it: Follow or Unfollow. */
  @media (max-width: 479px) {
    [data-following] {
      display: none;
    }
  }
  /* The learner's own row; it also says so in words (NFR-31). */
  > li[data-self='true'] {
    border-color: transparent;
    border-radius: ${({ theme }) => theme.radii.medium};
    background: ${({ theme }) => wash(theme, theme.colors.primary)};
    & + li {
      border-color: transparent;
    }
  }
`;

const MEDALS = ['#e8b931', '#b9bec7', '#d08b52'];

const Rank = styled.span<{ place: number }>`
  flex: none;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: ${({ place }) => MEDALS[place - 1] ?? 'none'};
  color: ${({ place, theme }) => (MEDALS[place - 1] ? '#241c10' : theme.colors.textMuted)};
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`;

const Xp = styled.span`
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

// FR-180, FR-184: this week's board. Opted-out learners see it but are not listed.
// FR-182 (#367): each other learner's row follows or unfollows them; the friends list follows.
/** Render inside a FriendsProvider (SocialPage), which it shares with the friends list. */
export default function Leaderboard() {
  const { t } = useTranslation();
  const api = useApi();
  const { user } = useSession();
  const friends = useFriends();
  const [board, setBoard] = useState<Board | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    api.GET('/api/v1/leaderboard').then(setBoard, (err) => setProblem(apiErrorMessage(t, err)));
  }, [api, t]);

  async function toggle(entry: Board['entries'][number], following: boolean) {
    setProblem(null);
    const target = { id: entry.userId, displayName: entry.displayName };
    try {
      await (following ? friends.unfollow(target) : friends.follow(target));
    } catch (err) {
      setProblem(apiErrorMessage(t, err));
    }
  }

  const unknown = friends.following === null && friends.problem !== '';
  return (
    <Sheet aria-labelledby="leaderboard-heading">
      <h2 id="leaderboard-heading">{t('leaderboard.title')}</h2>
      {problem && <p role="alert">{problem}</p>}
      {/* The friends list says why it failed; here, only that following must wait. */}
      {unknown && board && board.entries.length > 0 && (
        <p>
          {t('leaderboard.friendsUnknown')}{' '}
          <Button variant="secondary" onClick={friends.retry}>
            {t('leaderboard.retry')}
          </Button>
        </p>
      )}
      {user && !user.settings.appearOnLeaderboard && <p>{t('leaderboard.optedOut')}</p>}
      {board && board.entries.length === 0 && <p>{t('leaderboard.empty')}</p>}
      <Board>
        {board?.entries.map((e) => {
          const self = e.userId === user?.id;
          // Until the friends list loads, whether a learner is followed is unknown: no button.
          const following = friends.following?.includes(e.userId);
          const action = following ? t('social.friends.unfollow') : t('leaderboard.follow');
          return (
            <li key={e.userId} data-self={self}>
              <Rank place={e.rank}>{e.rank}</Rank>
              <Avatar name={e.displayName} />
              <div>
                <strong>{e.displayName}</strong>
                {self && <small>{`(${t('leaderboard.you')})`}</small>}
                {following && <small data-following>{`(${t('leaderboard.following')})`}</small>}
              </div>
              <Xp>{t('leaderboard.xp', { xp: e.xp })}</Xp>
              {!self && following !== undefined && (
                <Button
                  variant="secondary"
                  // One follow or unfollow at a time. aria-disabled, not disabled, so focus
                  // stays on the button while it is sent.
                  aria-disabled={friends.busy}
                  aria-label={t('social.friends.forFriend', { action, name: e.displayName })}
                  onClick={() => void toggle(e, following)}
                >
                  {action}
                </Button>
              )}
            </li>
          );
        })}
      </Board>
      {/* What the last follow or unfollow did, from here or the friends list. */}
      <p role="status">{friends.status}</p>
    </Sheet>
  );
}
