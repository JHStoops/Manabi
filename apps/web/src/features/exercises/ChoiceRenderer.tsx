import { useEffect, useId, useState } from 'react';
import styled from '@emotion/styled';
import type { ChoicePayload } from '@manabi/core';
import type { ExerciseRendererProps } from './registry';
import { PromptText } from './PromptText';
import { ChoiceButton } from './ui';

// EX-01 multiple choice (FR-042). SDD section 9: keys 1 to 4 choose an option.

const Options = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing(3)};
  button {
    justify-content: flex-start;
    gap: ${({ theme }) => theme.spacing(3)};
    min-height: 60px;
    text-align: start;
  }
`;

const Shortcut = styled.span`
  flex: none;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
  /* A phone has no keys to hint at. */
  @media (hover: none) {
    display: none;
  }
`;

export default function ChoiceRenderer({
  payload,
  plugin,
  onAnswer,
}: ExerciseRendererProps<ChoicePayload, number>) {
  const promptId = useId();
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    const choose = (event: KeyboardEvent) => {
      const { target } = event;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      // Typing into a field is never a shortcut.
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable]'))
        return;
      const index = ['1', '2', '3', '4'].indexOf(event.key);
      if (index < 0 || index >= payload.options.length) return;
      setSelected(index);
      onAnswer(index);
    };
    window.addEventListener('keydown', choose);
    return () => window.removeEventListener('keydown', choose);
  }, [payload, onAnswer]);

  return (
    <div>
      <PromptText
        id={promptId}
        text={payload.prompt}
        word={payload.promptWord}
        lang={plugin.code}
      />
      <Options role="group" aria-labelledby={promptId}>
        {payload.options.map((option, index) => (
          <ChoiceButton
            key={index}
            type="button"
            aria-pressed={selected === index}
            aria-keyshortcuts={String(index + 1)}
            onClick={() => {
              setSelected(index);
              onAnswer(index);
            }}
          >
            <Shortcut aria-hidden="true">{index + 1}</Shortcut>
            {option.text}
          </ChoiceButton>
        ))}
      </Options>
    </div>
  );
}
