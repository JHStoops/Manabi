import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { WORD_BANK_TYPE } from '@manabi/core';
import type { LanguagePlugin } from '@manabi/core';
import { Button } from '../../ui';
import { getExerciseRenderer } from './registry';
import { answerFromTiles, toWordBankPayload } from './wordBankAlternative';

// FR-144, Product Spec section 8: at every width a typed exercise offers a word bank, by default
// or as the learner's setting says, with a toggle to type. The answer still goes to the player as
// the typed exercise's own answer, so grading is unchanged.

const Toggle = styled(Button)`
  margin-top: ${({ theme }) => theme.spacing(4)};
`;

export function WordBankAlternative({
  type,
  payload,
  plugin,
  preferred,
  onAnswer,
  children,
}: {
  type: string;
  payload: unknown;
  plugin: LanguagePlugin;
  /** The learner's "start as a word bank" setting: where the toggle starts. */
  preferred: boolean;
  onAnswer(answer: unknown): void;
  /** The exercise's own renderer. */
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const bank = useMemo(() => toWordBankPayload(type, payload, plugin), [type, payload, plugin]);
  const [on, setOn] = useState(preferred);
  if (!bank) return <>{children}</>;
  const WordBank = getExerciseRenderer(WORD_BANK_TYPE);
  return (
    <>
      {on ? (
        <WordBank
          payload={bank}
          plugin={plugin}
          onAnswer={(order) => onAnswer(answerFromTiles(bank, order as number[]))}
        />
      ) : (
        children
      )}
      <Toggle
        variant="quiet"
        type="button"
        onClick={() => {
          setOn(!on);
          onAnswer(''); // the other form starts empty
        }}
      >
        {t(on ? 'exercise.wordBank.typeInstead' : 'exercise.wordBank.useInstead')}
      </Toggle>
    </>
  );
}
