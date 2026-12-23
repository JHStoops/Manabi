import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import type { WordBankPayload } from '@manabi/core';
import { well } from '../../theme';
import type { ExerciseRendererProps } from './registry';
import { MixedText, VisuallyHidden } from '../../ui';
import { ChoiceButton, PROMPT_ID, Prompt, shuffled } from './ui';

// EX-03 word bank (FR-042): tap bank tiles to add them to the answer, tap an answer tile to put
// it back, and move a focused answer tile with the arrow keys.

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing(2)};
  min-height: 52px;
  margin-bottom: ${({ theme }) => theme.spacing(4)};
`;

const Answer = styled(Row)`
  align-content: flex-start;
  min-height: 84px;
  padding: ${({ theme }) => theme.spacing(3)};
  border-radius: ${({ theme }) => theme.radii.large};
  background: ${({ theme }) => well(theme)};
`;

/** A used tile leaves its hollow behind, so the bank keeps its shape. */
const Bank = styled(Row)`
  > [aria-disabled='true'] {
    color: transparent;
  }
`;

const Hint = styled.p`
  font-size: ${({ theme }) => theme.fontSizes.small};
  color: ${({ theme }) => theme.colors.textMuted};
`;

export default function WordBankRenderer({
  payload,
  plugin,
  onAnswer,
}: ExerciseRendererProps<WordBankPayload, number[]>) {
  const { t } = useTranslation();
  const hintId = useId();
  const bank = [...payload.answer.tiles, ...payload.distractors];
  const [bankOrder] = useState(() => shuffled(bank.map((_, index) => index)));
  const [built, setBuilt] = useState<number[]>([]);
  const root = useRef<HTMLDivElement>(null);
  // A tile button that leaves or moves loses focus; this selector says where focus goes next.
  const focusNext = useRef<string | null>(null);

  useEffect(() => {
    if (!focusNext.current) return;
    root.current?.querySelector<HTMLElement>(focusNext.current)?.focus();
    focusNext.current = null;
  }, [built]);

  const update = (next: number[], focus: string | null) => {
    focusNext.current = focus;
    setBuilt(next);
    onAnswer(next);
  };

  const move = (event: KeyboardEvent, position: number) => {
    const to = position + (event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0);
    if (to === position || to < 0 || to >= built.length) return;
    event.preventDefault();
    const next = [...built];
    [next[position], next[to]] = [next[to]!, next[position]!];
    update(next, `[data-built="${built[position]}"]`);
  };

  return (
    <div ref={root}>
      <Prompt id={PROMPT_ID}>
        <MixedText text={payload.prompt} lang={plugin.code} />
      </Prompt>
      <Answer role="group" aria-label={t('exercise.wordBank.answer')} aria-describedby={hintId}>
        {built.map((index, position) => (
          <ChoiceButton
            key={index}
            type="button"
            data-built={index}
            onClick={() =>
              update(
                built.filter((i) => i !== index),
                `[data-bank="${index}"]`,
              )
            }
            onKeyDown={(event) => move(event, position)}
          >
            <span>
              <MixedText text={bank[index]!.surface} lang={plugin.code} />
            </span>
          </ChoiceButton>
        ))}
      </Answer>
      {/* The answer so far, said as it changes: a tile added keeps the focus in the bank. */}
      <VisuallyHidden aria-live="polite">
        <MixedText text={built.map((i) => bank[i]!.surface).join(' ')} lang={plugin.code} />
      </VisuallyHidden>
      <Bank role="group" aria-label={t('exercise.wordBank.bank')}>
        {bankOrder.map((index) => {
          const used = built.includes(index);
          return (
            <ChoiceButton
              key={index}
              type="button"
              data-bank={index}
              aria-disabled={used}
              onClick={() => !used && update([...built, index], null)}
            >
              <span>
                <MixedText text={bank[index]!.surface} lang={plugin.code} />
              </span>
            </ChoiceButton>
          );
        })}
      </Bank>
      <Hint id={hintId}>{t('exercise.wordBank.hint')}</Hint>
    </div>
  );
}
