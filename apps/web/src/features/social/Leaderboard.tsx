import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Leaderboard as Board } from '@manabi/core';
import { useApi, useSession } from '../../state/session';
import { Button } from '../../ui';
import { apiErrorMessage } from '../auth/ui';
import { useFriends } from './friends';

// FR-180, FR-184: this week's board. Opted-out learners see it but are not listed.
// FR-182 (#367): each other learner's row follows or unfollows them; the friends list follows.
export default function Leaderboard() {
  const { t } = useTranslation();
  const api = useApi();
  const { user } = useSession();
  const { friends, follow, unfollow } = useFriends();
  const [board, setBoard] = useState<Board | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The learner whose follow or unfollow is in flight, so it is not sent twice.
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    api.GET('/api/v1/leaderboard').then(setBoard, (err) => setProblem(apiErrorMessage(t, err)));
  }, [api, t]);

  async function toggle(entry: Board['entries'][number], following: boolean) {
    if (busy !== null) return;
    setProblem(null);
    setBusy(entry.userId);
    try {
      await (following ? unfollow : follow)(entry.userId);
    } catch (err) {
      setProblem(apiErrorMessage(t, err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="leaderboard-heading">
      <h2 id="leaderboard-heading">{t('leaderboard.title')}</h2>
      {problem && <p role="alert">{problem}</p>}
      {user && !user.settings.appearOnLeaderboard && <p>{t('leaderboard.optedOut')}</p>}
      {board && board.entries.length === 0 && <p>{t('leaderboard.empty')}</p>}
      <ol>
        {board?.entries.map((e) => {
          const self = e.userId === user?.id;
          // Until the friends list loads, whether a learner is followed is unknown: no button.
          const following = friends?.some((f) => f.id === e.userId);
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
                    // aria-disabled, not disabled, so focus stays on the button while it is sent.
                    aria-disabled={busy === e.userId}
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
    </section>
  );
}
