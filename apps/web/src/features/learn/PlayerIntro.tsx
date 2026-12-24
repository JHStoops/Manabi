import styled from '@emotion/styled';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { TEST_OUT_PASS_ACCURACY } from '@manabi/core';
import type { LanguagePlugin, LessonPreview, LessonSession } from '@manabi/core';
import { panel, wash } from '../../theme';
import { Button } from '../../ui';
import { AnnotatedText } from '../text/AnnotatedText';
import type { PlayerSession } from './lessonPlayer';
import { savedAnswers } from './lessonPlayer';
import { lessonIcons } from './PathTrack';
import { itemTile, newItems } from './teachingItems';

/** The sessions whose words may be beyond the learner's path, by where their texts are. */
type BeyondTexts = 'topics' | 'components' | 'listening' | 'practiceModes';

/** What an intro says under its heading. */
interface IntroTexts {
  text: string;
  /** Where the path teaches what the session practises too early. */
  beyond?: { texts: BeyondTexts; place: { levelCode: string; unitTitle: string } | null };
}

/** The intro of every session but a lesson and a drill; `left` exercises are still to play. */
function introTexts(t: TFunction, session: PlayerSession, left: number): IntroTexts {
  const count = session.exercises.length;
  // A review mixes courses, so it names no plugin of its own.
  if (!('plugin' in session)) return { text: t('review.intro', { count: left }) };
  // Owner decision on #288: nothing is locked; a note says when the session has words beyond the
  // learner's path. Their teaching cards come first.
  if ('topic' in session) {
    return {
      text: t('topics.intro', { count }),
      beyond: { texts: 'topics', place: session.beyond },
    };
  }
  // FR-253: nothing to teach first; the beyond note was shown on the story itself.
  if ('storyTitle' in session) return { text: t('stories.intro', { count }) };
  // FR-250, owner decision on #293: only learned items, so no teaching cards and no note.
  if ('studyList' in session) return { text: t('studyLists.intro', { count }) };
  // FR-248, owner decision on #294: as a topic session's intro, for a component's family.
  if ('component' in session) {
    return {
      text: t('components.intro', { count }),
      beyond: { texts: 'components', place: session.beyond },
    };
  }
  // FR-254, owner decision on #295: as a topic session's intro; the Japanese stays hidden until
  // each answer.
  if ('listening' in session) {
    return {
      text: t('listening.intro', { count }),
      beyond: { texts: 'listening', place: session.beyond },
    };
  }
  // FR-252: only learned characters, so no teaching cards and no beyond note.
  if ('script' in session) return { text: t('characterPractice.intro', { count }) };
  // FR-246, owner decision on #290: a note says when the path recommends the mode further on.
  if ('practiceMode' in session) {
    return {
      text: t('practiceModes.intro', { count }),
      beyond: { texts: 'practiceModes', place: session.beyond },
    };
  }
  if ('challenge' in session) return { text: t('challenge.intro', { count }) };
  // FR-259: a section test-out also says how many units it covers.
  if ('sectionId' in session) {
    return {
      text: t('testOut.sectionIntro', {
        count: session.unitIds.length,
        exercises: count,
        pass: TEST_OUT_PASS_ACCURACY,
      }),
    };
  }
  // FR-024: a test-out names its unit, length and pass mark.
  return { text: t('testOut.intro', { count, pass: TEST_OUT_PASS_ACCURACY }) };
}

/** The note about what is beyond the learner's path; dismissed, it stays hidden. */
function BeyondNote({ texts, place }: NonNullable<IntroTexts['beyond']>) {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(false);
  if (!place || dismissed) return null;
  return (
    <p role="note">
      {t(`${texts}.beyond`, { level: place.levelCode, unit: place.unitTitle })}{' '}
      <Button type="button" variant="quiet" onClick={() => setDismissed(true)}>
        {t(`${texts}.dismiss`)}
      </Button>
    </p>
  );
}

/** The player's first screen (Product Spec section 4): what the session is and holds. */
export function PlayerIntro({
  session,
  heading,
  plugin,
  left,
}: {
  session: PlayerSession;
  heading: ReactNode;
  plugin: LanguagePlugin | undefined;
  left: number;
}) {
  const { t } = useTranslation();
  const answered = Object.keys(savedAnswers(session)).length;
  return (
    <>
      <Content {...{ session, heading, plugin, left }} />
      {/* FR-260, FR-262: a resumed session says how far the learner had come. */}
      {answered > 0 && (
        <p role="note">
          {t('player.resumed', { count: answered, total: session.exercises.length })}
        </p>
      )}
    </>
  );
}

function Content({ session, heading, plugin, left }: Parameters<typeof PlayerIntro>[0]) {
  const { t } = useTranslation();
  if ('lessonTitle' in session) {
    return plugin && <LessonIntro {...{ session, heading, plugin }} />;
  }
  if ('drill' in session) {
    // Owner decision on #76: nothing is locked; an item beyond the learner's path says so here,
    // once per drill, and its teaching card comes first.
    return (
      plugin && (
        <>
          <h1>
            {t('drill.title')}{' '}
            <span lang={plugin.code}>
              <AnnotatedText
                plugin={plugin}
                tiles={[
                  itemTile(
                    session.item,
                    plugin.teachingCard(session.item, session.sectionLevel).term,
                  ),
                ]}
              />
            </span>
          </h1>
          <p>{t('drill.intro', { count: session.exercises.length })}</p>
          {session.beyond && (
            <p role="note">
              {t('drill.beyond', {
                level: session.beyond.levelCode,
                unit: session.beyond.unitTitle,
              })}
            </p>
          )}
        </>
      )
    );
  }
  const { text, beyond } = introTexts(t, session, left);
  return (
    <>
      <h1>{heading}</h1>
      <p>{text}</p>
      {beyond && <BeyondNote {...beyond} />}
    </>
  );
}

/** What a lesson is, before it starts: its type's icon, its title and what it brings. */
const Intro = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: ${({ theme }) => theme.spacing(4)};
  text-align: center;
  > span {
    display: grid;
    place-items: center;
    width: 88px;
    height: 88px;
    margin-bottom: ${({ theme }) => theme.spacing(4)};
    border-radius: 50%;
    background: ${({ theme }) => wash(theme, theme.colors.primary, 14)};
    color: ${({ theme }) => theme.colors.primary};
  }
  h1 {
    margin-bottom: ${({ theme }) => theme.spacing(1)};
  }
  p {
    margin: 0 0 ${({ theme }) => theme.spacing(2)};
    color: ${({ theme }) => theme.colors.textMuted};
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: ${({ theme }) => theme.spacing(2)};
    margin: ${({ theme }) => theme.spacing(3)} 0 ${({ theme }) => theme.spacing(5)};
    padding: 0;
    list-style: none;
  }
  li {
    ${({ theme }) => panel(theme)};
    padding: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(4)};
    border-radius: ${({ theme }) => theme.radii.medium};
    font-size: 1.375rem;
    text-align: center;
  }
  li > span,
  li [role='button'] {
    justify-content: center;
  }
`;

/** A lesson's title, type and the items it will teach (a kanji has two cards, one item). */
function LessonIntro({
  session,
  heading,
  plugin,
}: {
  session: LessonSession | LessonPreview;
  heading: ReactNode;
  plugin: LanguagePlugin;
}) {
  const { t } = useTranslation();
  const items = newItems(session.teachingCards);
  // FR-041 (#256): refreshers are not taught, so the intro only counts them.
  const refreshers = new Set(session.teachingCards.filter((c) => c.refresher).map((c) => c.item.id))
    .size;
  const LessonIcon = lessonIcons[session.lessonType];
  return (
    <Intro>
      <span aria-hidden="true">
        <LessonIcon size={44} />
      </span>
      <h1>{heading}</h1>
      <p>{t(`learn.lessonType.${session.lessonType}`)}</p>
      {/* FR-257: which of the lesson's rounds this is; the later ones only practise. */}
      {'rounds' in session && (session.rounds ?? 1) > 1 && (
        <>
          <p>{t('player.round', { round: session.round, total: session.rounds })}</p>
          {items.length === 0 && (
            <p>{t('player.introPractice', { count: session.exercises.length })}</p>
          )}
        </>
      )}
      {/* A listening or unit review lesson teaches no new items. */}
      {items.length > 0 && (
        <>
          <p>{t('player.intro', { count: items.length })}</p>
          <ul lang={plugin.code}>
            {items.map((item) => (
              <li key={item.id}>
                <AnnotatedText
                  plugin={plugin}
                  tiles={[itemTile(item, plugin.teachingCard(item, session.sectionLevel).term)]}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      {refreshers > 0 && <p>{t('player.introRefreshers', { count: refreshers })}</p>}
    </Intro>
  );
}
