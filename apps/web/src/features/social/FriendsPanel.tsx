import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { NudgeKind, PublicProfile } from '@manabi/core';
import { useApi } from '../../state/session';
import { Section } from '../admin/ui';
import { Button, Table } from '../../ui';
import { apiErrorMessage } from '../auth/ui';
import { useFriends } from './friends';

/**
 * FR-182, FR-183: followed learners with their stats, unfollow and the two nudge buttons. Render
 * inside a FriendsProvider (SocialPage), which it shares with the leaderboard.
 */
export function FriendsPanel() {
  const { t } = useTranslation();
  const api = useApi();
  const shared = useFriends();
  const friends = shared.friends ?? [];
  const [nudged, setNudged] = useState<number[]>([]);
  const [actionProblem, setMessage] = useState('');
  // An unfollow or nudge error, else the list's load error.
  const message = actionProblem || shared.problem;

  async function unfollow(friend: PublicProfile) {
    const action = t('social.friends.unfollow');
    if (!window.confirm(t('app.confirmAction', { action, name: friend.displayName }))) return;
    setMessage('');
    try {
      await shared.unfollow(friend);
    } catch (err) {
      setMessage(apiErrorMessage(t, err));
    }
  }

  async function nudge(friend: PublicProfile, kind: NudgeKind) {
    setMessage('');
    try {
      // Marked before the request so a double tap cannot send a second nudge.
      setNudged((ids) => [...ids, friend.id]);
      await api.POST('/api/v1/nudges', { body: { toUserId: friend.id, kind } });
    } catch (err) {
      setNudged((ids) => ids.filter((id) => id !== friend.id));
      setMessage(apiErrorMessage(t, err));
    }
  }

  return (
    <Section aria-labelledby="social-friends">
      <h2 id="social-friends">{t('social.friends.title')}</h2>
      {message && (
        <p role="alert">
          {message} {/* The list's own load or refresh failed: it can be loaded again. */}
          {!actionProblem && (
            <Button variant="secondary" onClick={shared.retry}>
              {t('leaderboard.retry')}
            </Button>
          )}
        </p>
      )}
      {shared.friends === null ? (
        !shared.problem && <p>{t('app.loading')}</p>
      ) : friends.length === 0 ? (
        <p>{t('social.friends.empty')}</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <th>{t('social.friends.name')}</th>
              <th>{t('social.friends.streak')}</th>
              <th>{t('social.friends.level')}</th>
              <th>{t('social.friends.weeklyXp')}</th>
              <th>{t('social.friends.section')}</th>
              <th>{t('social.friends.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {friends.map((f) => (
              <tr key={f.id}>
                <td>{f.displayName}</td>
                <td>{f.currentStreak}</td>
                <td>{f.level ?? '–'}</td>
                <td>{f.weeklyXp}</td>
                <td>{f.section ?? '–'}</td>
                <td>
                  {nudged.includes(f.id)
                    ? t('social.friends.nudgeSent')
                    : (['nice_work', 'keep_going'] as const).map((kind) => (
                        <Button
                          variant="secondary"
                          key={kind}
                          onClick={() => nudge(f, kind)}
                          aria-label={t('social.friends.forFriend', {
                            action: t(`social.friends.nudge.${kind}`),
                            name: f.displayName,
                          })}
                        >
                          {t(`social.friends.nudge.${kind}`)}
                        </Button>
                      ))}
                  <Button
                    variant="secondary"
                    // One follow or unfollow at a time, shared with the leaderboard.
                    aria-disabled={shared.busy}
                    onClick={() => unfollow(f)}
                    aria-label={t('social.friends.forFriend', {
                      action: t('social.friends.unfollow'),
                      name: f.displayName,
                    })}
                  >
                    {t('social.friends.unfollow')}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Section>
  );
}
