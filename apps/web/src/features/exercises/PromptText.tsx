import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import type { PromptWord } from '@manabi/core';
import { Button } from '../../ui';
import { SpeakerButtons } from '../audio/SpeakerButton';
import { Prompt } from './ui';

// FR-138 (#453): a prompt whose word opens a small popover with its reading, its sound and, on
// request, its meaning, instead of printing the reading in the prompt.

const Block = styled.div`
  position: relative;
`;

/** Marked by a dashed underline, not color alone (NFR-31). */
const Word = styled.button`
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
  text-decoration: underline dashed;
  text-underline-offset: 0.25em;
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary};
  }
`;

const Popover = styled.div`
  position: absolute;
  z-index: 10;
  box-sizing: border-box;
  max-width: 100%;
  display: grid;
  justify-items: start;
  gap: ${({ theme }) => theme.spacing(2)};
  margin-top: ${({ theme }) => theme.spacing(1)};
  padding: ${({ theme }) => theme.spacing(3)};
  border: 2px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.medium};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  box-shadow: 0 4px 16px rgb(0 0 0 / 30%);
  p {
    margin: 0;
  }
`;

export function PromptText({
  id,
  text,
  word,
  lang,
}: {
  id: string;
  text: string;
  word?: PromptWord;
  /** The course language's code. */
  lang: string;
}) {
  const at = word ? text.indexOf(word.text) : -1;
  if (!word || at < 0) return <Prompt id={id}>{text}</Prompt>;
  return (
    <WordPrompt
      id={id}
      before={text.slice(0, at)}
      after={text.slice(at + word.text.length)}
      word={word}
      lang={lang}
    />
  );
}

function WordPrompt({
  id,
  before,
  after,
  word,
  lang,
}: {
  id: string;
  before: string;
  after: string;
  word: PromptWord;
  lang: string;
}) {
  const { t } = useTranslation();
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const [showMeaning, setShowMeaning] = useState(false);
  const [place, setPlace] = useState({ left: 0, top: 0 });
  const block = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);

  // Under the word, moved left as far as needed to stay inside the prompt's width.
  useLayoutEffect(() => {
    if (!open || !block.current || !button.current || !popover.current) return;
    const { offsetLeft, offsetTop, offsetHeight } = button.current;
    const room = block.current.clientWidth - popover.current.offsetWidth;
    setPlace({ left: Math.max(0, Math.min(offsetLeft, room)), top: offsetTop + offsetHeight });
  }, [open, showMeaning]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!popover.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <Block ref={block}>
      <Prompt id={id}>
        {before}
        <Word
          ref={button}
          type="button"
          lang={lang}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          onClick={() => {
            setShowMeaning(false);
            setOpen(!open);
          }}
        >
          {word.text}
        </Word>
        {after}
      </Prompt>
      {open && (
        <Popover
          ref={popover}
          id={popoverId}
          role="dialog"
          aria-label={t('promptWord.label', { word: word.text })}
          style={place}
        >
          {word.reading && <p lang={lang}>{word.reading}</p>}
          <SpeakerButtons
            what="word"
            reading={word.spoken}
            owner={word.itemId ? { type: 'item', id: word.itemId } : null}
          />
          {word.meaning && (
            <Button
              variant="quiet"
              type="button"
              aria-expanded={showMeaning}
              onClick={() => setShowMeaning(!showMeaning)}
            >
              {t(showMeaning ? 'promptWord.hideMeaning' : 'promptWord.showMeaning')}
            </Button>
          )}
          {showMeaning && <p>{word.meaning}</p>}
        </Popover>
      )}
    </Block>
  );
}
