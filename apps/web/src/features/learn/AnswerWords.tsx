import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import type { AnswerText, ChoicePayload, LanguagePlugin, SessionExercise } from '@manabi/core';
import { SpeakerButton } from '../audio/SpeakerButton';
import { AnnotatedText } from '../text/AnnotatedText';
import { Said, Speakers } from './playerStyles';

/**
 * DR-12: an exercise's answer text, when its payload has one (typed, word bank, fill blank) and
 * it is in the course language. shortcut: a fill-blank speaks only the blank word, as `before`
 * and `after` have no stored readings; upgrade when they gain tiles.
 */
function answerText(payload: unknown): AnswerText | undefined {
  const { answer, accept, answerLanguage } = payload as {
    answer?: AnswerText;
    accept?: AnswerText[];
    answerLanguage?: string;
  };
  return answerLanguage === 'base' ? undefined : (answer ?? accept?.[0]);
}

/** After an exercise: its answer's words, which can be tapped, and how it sounds. */
export function AnswerWords({
  exercise,
  plugin,
}: {
  exercise: SessionExercise;
  plugin: LanguagePlugin;
}) {
  const { t } = useTranslation();
  // FR-135: hear the answer after feedback; choice exercises have no tiles, so no button yet.
  const answer = answerText(exercise.payload);
  // Some exercise types' `answer` is plain text, with no tiles.
  const answerReading = answer ? plugin.readingOf(answer.tiles ?? []) : '';
  // FR-093 (#76): once answered, the answer's words are tappable: its tiles, or a choice's
  // options in the course language, each one item.
  const choice = exercise.type === 'choice' ? (exercise.payload as ChoicePayload) : undefined;
  const optionTiles = (choice?.options ?? []).flatMap(({ text, itemId }) => {
    const tile = { surface: text, base: text, reading: text, itemId };
    return itemId && plugin.lookupKeys([tile]).length > 0 ? [tile] : [];
  });

  return (
    <Said>
      {answer?.tiles?.length ? (
        <p>
          {t('player.answerWords')}{' '}
          <AnnotatedText plugin={plugin} tiles={answer.tiles} text={answer.text} />
        </p>
      ) : optionTiles.length > 0 ? (
        <p>
          {t('player.optionWords')}{' '}
          {optionTiles.map((tile) => (
            <Fragment key={tile.itemId}>
              <AnnotatedText plugin={plugin} tiles={[tile]} />{' '}
            </Fragment>
          ))}
        </p>
      ) : null}
      {answerReading && (
        <Speakers>
          {/* FR-130 (#276): the answer's server clip, when one says it. */}
          <SpeakerButton what="answer" reading={answerReading} owner={exercise.answerClip} />
          <SpeakerButton what="answer" reading={answerReading} owner={exercise.answerClip} slow />
        </Speakers>
      )}
    </Said>
  );
}
