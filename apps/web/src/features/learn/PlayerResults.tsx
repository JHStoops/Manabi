import { useTranslation } from 'react-i18next';
import { TEST_OUT_PASS_ACCURACY } from '@manabi/core';
import type { LanguagePlugin } from '@manabi/core';
import { Confetti } from '../../theme';
import { LessonResults, Stat, Stats } from './LessonResults';
import type { PlayerCompletion, PlayerSession } from './lessonPlayer';
import { Saved } from './playerStyles';
import { newItems } from './teachingItems';

/** FR-114: the end of a review. Every answer is already saved; this only summarises them. */
export function ReviewResults({ tally }: { tally: { first: number; right: number; xp: number } }) {
  const { t } = useTranslation();
  return (
    <Saved>
      <Confetti />
      <h1>{t('review.done')}</h1>
      <Stats>
        <Stat kind="xp">{t('results.xpEarned', { count: tally.xp })}</Stat>
        <Stat kind="accuracy">
          {t('player.accuracy', {
            accuracy: Math.round((100 * tally.right) / Math.max(1, tally.first)),
          })}
        </Stat>
      </Stats>
    </Saved>
  );
}

/** What the server (or a preview) made of the session. */
export function PlayerResults({
  completion,
  roundsLeft,
  session,
  plugin,
}: {
  completion: PlayerCompletion;
  /** FR-257: the lesson's rounds still to play. */
  roundsLeft: number;
  session: PlayerSession | null;
  plugin: LanguagePlugin | undefined;
}) {
  const { t } = useTranslation();
  return (
    <Saved>
      {(!('passed' in completion) || completion.passed) && <Confetti />}
      <h1>
        {'passed' in completion
          ? t(
              !completion.passed
                ? 'testOut.failed'
                : 'sectionId' in completion
                  ? 'testOut.sectionPassed'
                  : 'testOut.passed',
              { pass: TEST_OUT_PASS_ACCURACY },
            )
          : 'unitId' in completion
            ? t('challenge.done')
            : 'itemKey' in completion ||
                'topicKey' in completion ||
                'storyKey' in completion ||
                'modeId' in completion ||
                'studyListId' in completion ||
                'component' in completion ||
                'listening' in completion ||
                'script' in completion
              ? t('drill.done')
              : roundsLeft && 'roundsDone' in completion
                ? t('player.roundDone', {
                    round: completion.roundsDone,
                    total: completion.rounds,
                  })
                : t('area.lesson')}
      </h1>
      {/* FR-257: the lesson is complete, and the next one open, only after its last round. */}
      {roundsLeft > 0 && <p>{t('player.roundsLeft', { count: roundsLeft })}</p>}
      <Stats>
        {'xpEarned' in completion && (
          <Stat kind="xp">{t('results.xpEarned', { count: completion.xpEarned })}</Stat>
        )}
        <Stat kind="accuracy">{t('player.accuracy', { accuracy: completion.accuracy })}</Stat>
      </Stats>
      {'xpEarned' in completion ? (
        <LessonResults
          totalXp={completion.totalXp}
          // FR-250: a lesson's taught items, each with "Add to list".
          taught={
            session && 'lessonTitle' in session && plugin
              ? newItems(session.teachingCards).map((item) => ({
                  key: item.key,
                  term: plugin.teachingCard(item, session.sectionLevel).term,
                }))
              : []
          }
          lang={plugin?.code}
        />
      ) : (
        <p>{t('lessonEditor.previewNote')}</p>
      )}
    </Saved>
  );
}
