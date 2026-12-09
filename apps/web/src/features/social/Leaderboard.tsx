import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Leaderboard as Board } from '@manabi/core';
import { useApi, useSession } from '../../state/session';
import { Button } from '../../ui';
import { apiErrorMessage } from '../auth/ui';
import { useFriends } from './friends';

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
    <section aria-labelledby="leaderboard-heading">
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
      <ol>
        {board?.entries.map((e) => {
          const self = e.userId === user?.id;
          // Until the friends list loads, whether a learner is followed is unknown: no button.
          const following = friends.following?.includes(e.userId);
          const action = following ? t('social.friends.unfollow') : t('leaderboard.follow');
          return (
            <li key={e.userId} value={e.rank}>
              {t('leaderboard.row', { rank: e.rank, name: e.displayName, xp: e.xp })}
              {self && ` (${t('leaderboard.you')})`}
              {!self && following !== undefined && (
                <>
                  {following && ` (${t('leaderboard.following')})`}{' '}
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
                </>
              )}
            </li>
          );
        })}
      </ol>
      {/* What the last follow or unfollow did, from here or the friends list. */}
      <p role="status">{friends.status}</p>
    </section>
  );
}
