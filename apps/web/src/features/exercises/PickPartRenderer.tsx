import { useId, useState } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import type { PickPartPayload } from '@manabi/core';
import type { ExerciseRendererProps } from './registry';
import { MixedText, VisuallyHidden } from '../../ui';
import { ChoiceButton, PROMPT_ID, Prompt } from './ui';

// EX-13 pick the part (FR-266): the text large, the parts that can be picked as buttons in it.

const Text = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)} 3px;
  margin: 0 0 ${({ theme }) => theme.spacing(3)};
  font-size: 2rem;
  line-height: 1.4;
  color: ${({ theme }) => theme.colors.text};
`;

/** The text once answered. */
const Answered = styled(Text)`
  display: block;
  /* A very long word breaks rather than run off a phone. */
  overflow-wrap: anywhere;
`;

/** A part to pick with the plain text before it: a long word breaks between these only. */
const Piece = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 3px;
`;

const Part = styled(ChoiceButton)`
  min-width: 44px;
  padding: 0 ${({ theme }) => theme.spacing(2)};
  font-size: inherit;
`;

const Meaning = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.textMuted};
`;

export default function PickPartRenderer({
  payload,
  plugin,
  onAnswer,
  checked,
}: ExerciseRendererProps<PickPartPayload, number>) {
  const { t } = useTranslation();
  const wordId = useId();
  const [picked, setPicked] = useState<number | null>(null);
  const { parts } = payload;
  const picks = parts.flatMap((part, index) => (part.pick ? [index] : []));
  const last = picks.at(-1)!;
  /** Each part to pick with the plain parts before it, and after the last one the rest. */
  const pieces = picks.map((index, i) => ({
    index,
    before: parts.slice(i === 0 ? 0 : picks[i - 1]! + 1, index),
    after: index === last ? parts.slice(index + 1) : [],
  }));
  const plain = (some: typeof parts) =>
    some.map((part, i) => (
      <span key={i} aria-hidden="true">
        {part.text}
      </span>
    ));
  return (
    <div>
      <Prompt id={PROMPT_ID}>
        <MixedText text={payload.prompt} lang={plugin.code} />
      </Prompt>
      {checked ? (
        <Answered as="p">
          <MixedText text={payload.answer.text} lang={plugin.code} />
        </Answered>
      ) : (
        <Text role="group" aria-labelledby={`${PROMPT_ID} ${wordId}`}>
          {/* The whole word, as a screen reader would spell out its pieces. */}
          <VisuallyHidden id={wordId} lang={plugin.code}>
            {parts.map((part) => part.text).join('')}
          </VisuallyHidden>
          {pieces.map(({ index, before, after }, i) => (
            <Piece key={index} lang={plugin.code}>
              {plain(before)}
              <Part
                type="button"
                aria-pressed={picked === index}
                onClick={() => {
                  setPicked(index);
                  onAnswer(index);
                }}
              >
                {parts[index]!.text}
                {/* A letter can occur twice: say which one this is. */}
                <VisuallyHidden lang="en">
                  {t('exercise.pickPart', { position: i + 1, total: pieces.length })}
                </VisuallyHidden>
              </Part>
              {plain(after)}
            </Piece>
          ))}
        </Text>
      )}
      {payload.meaning && <Meaning>{payload.meaning}</Meaning>}
    </div>
  );
}
