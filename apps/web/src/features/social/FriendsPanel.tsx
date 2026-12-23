import { useState, useRef } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import type { NudgeKind, PublicProfile } from '@manabi/core';
import { useApi } from '../../state/session';
import { panel } from '../../theme';
import { Avatar, Button, focusOnMount } from '../../ui';
import { apiErrorMessage } from '../auth/ui';
import { useFriends } from './friends';

const Friends = styled.ul`
  list-style: none;
  display: grid;
  gap: ${({ theme }) => theme.spacing(3)};
  margin: 0;
  padding: 0;
  > li {
    ${({ theme }) => panel(theme)};
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: ${({ theme }) => theme.spacing(3)};
    padding: ${({ theme }) => theme.spacing(4)};
  }
  h3,
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  p,
  dt {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
  dl {
    grid-column: 1 / -1;
    display: flex;
    gap: ${({ theme }) => theme.spacing(6)};
    margin: 0;
  }
  dl > div {
    display: flex;
    flex-direction: column-reverse;
  }
  dd {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
`;

const Actions = styled.div`
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)};
  > :last-child {
    margin-left: auto;
  }
`;

/**
 * FR-182, FR-183: followed learners with their stats, unfollow and the two nudge buttons. Render
 * inside a FriendsProvider (SocialPage), which it shares with the leaderboard.
 */
export function FriendsPanel() {
  const { t } = useTranslation();
  const api = useApi();
  const shared = useFriends();
  const friends = shared.friends ?? [];
  const heading = useRef<HTMLHeadingElement>(null);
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
      // The friend's buttons are gone; the heading keeps the focus in the list.
      heading.current?.focus();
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
      heading.current?.focus();
      setMessage(apiErrorMessage(t, err));
    }
  }

  return (
    <section aria-labelledby="social-friends">
      <h2 id="social-friends" ref={heading} tabIndex={-1}>
        {t('social.friends.title')}
      </h2>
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
        <Friends>
          {friends.map((f) => (
            <li key={f.id}>
              <Avatar name={f.displayName} size={48} />
              <div>
                <h3>{f.displayName}</h3>
                {f.section && <p>{f.section}</p>}
              </div>
              <dl>
                {(
                  [
                    ['streak', f.currentStreak],
                    ['level', f.level ?? '–'],
                    ['weeklyXp', f.weeklyXp],
                  ] as const
                ).map(([key, value]) => (
                  <div key={key}>
                    <dt>{t(`social.friends.${key}`)}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <Actions>
                {nudged.includes(f.id) ? (
                  // Takes the place, and the focus, of the button that was pressed.
                  <span ref={focusOnMount} tabIndex={-1}>
                    {t('social.friends.nudgeSent')}
                  </span>
                ) : (
                  (['nice_work', 'keep_going'] as const).map((kind) => (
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
                  ))
                )}
                <Button
                  variant="quiet"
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
              </Actions>
            </li>
          ))}
        </Friends>
      )}
    </section>
  );
}
