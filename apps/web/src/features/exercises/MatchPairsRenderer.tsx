import { useState } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import type { MatchPairsPayload } from '@manabi/core';
import { clipUrl, useSpeech } from '../audio/speech';
import type { ExerciseRendererProps } from './registry';
import { MixedText, VisuallyHidden } from '../../ui';
import { ChoiceButton, PROMPT_ID, Prompt, shuffled } from './ui';

// EX-02 match pairs (FR-042): tap a term and a match to pair them. A wrong pairing is retried
// (Product Spec section 4); the answer is reported once every pair is matched. FR-137 (#452): a
// tapped term is spoken; matches (meanings) are silent.

const Columns = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: ${({ theme }) => theme.spacing(3)};
`;

const Column = styled.div`
  align-content: start;
  button {
    min-height: 60px;
    overflow-wrap: anywhere;
  }
  display: grid;
  gap: ${({ theme }) => theme.spacing(3)};
`;

type Side = 'term' | 'match';

// NFR-31: a matched pair is marked by an icon, not color alone.
const matchedIcon = <Check size={18} strokeWidth={3} aria-hidden="true" />;

export default function MatchPairsRenderer({
  payload,
  plugin,
  onAnswer,
}: ExerciseRendererProps<MatchPairsPayload, number[]>) {
  const { t } = useTranslation();
  const { speak } = useSpeech();
  const [matchOrder] = useState(() => shuffled(payload.pairs.map((_, index) => index)));
  const [selected, setSelected] = useState<{ side: Side; index: number } | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  // What the last pairing came to. `tries` makes the same message, said again, a new one.
  const [said, setSaid] = useState({ tries: 0, missed: false, text: '' });

  const tap = (side: Side, index: number) => {
    if (matched.includes(index)) return;
    const { term, itemId } = payload.pairs[index]!;
    // A term is its item's written form, in the course language; without an item it may not be.
    if (side === 'term' && itemId) {
      const url = clipUrl({ type: 'item', id: itemId });
      void speak({ reading: term, clip: () => Promise.resolve(url) });
    }
    if (!selected || selected.side === side) {
      setSelected(selected?.side === side && selected.index === index ? null : { side, index });
      return;
    }
    setSelected(null);
    const missed = selected.index !== index;
    const next = missed ? matched : [...matched, index];
    setSaid({
      tries: said.tries + 1,
      missed,
      text: missed
        ? t('exercise.notAPair')
        : t('exercise.paired', {
            term: payload.pairs[index]!.term,
            match: payload.pairs[index]!.match,
            done: next.length,
            total: payload.pairs.length,
          }),
    });
    if (missed) return;
    setMatched(next);
    if (next.length === payload.pairs.length) onAnswer(payload.pairs.map((_, term) => term));
  };

  const button = (side: Side, index: number) => {
    const done = matched.includes(index);
    const text = side === 'term' ? payload.pairs[index]!.term : payload.pairs[index]!.match;
    return (
      <ChoiceButton
        key={index}
        type="button"
        aria-disabled={done}
        aria-pressed={selected?.side === side && selected.index === index}
        onClick={() => tap(side, index)}
      >
        {done && matchedIcon}
        {/* A term with an item is in the course language, whatever its script (WCAG 3.1.2). */}
        {side === 'term' && payload.pairs[index]!.itemId ? (
          <span lang={plugin.code}>{text}</span>
        ) : (
          <span>
            <MixedText text={text} lang={plugin.code} />
          </span>
        )}
        {done && <VisuallyHidden>{t('exercise.matched')}</VisuallyHidden>}
      </ChoiceButton>
    );
  };

  const Said = said.missed ? 'span' : VisuallyHidden;
  return (
    <div>
      <Prompt id={PROMPT_ID}>{t('exercise.matchPairs')}</Prompt>
      <Columns>
        <Column>{payload.pairs.map((_, index) => button('term', index))}</Column>
        <Column>{matchOrder.map((index) => button('match', index))}</Column>
      </Columns>
      <p role="status">
        {/* A match shows on its buttons, so it is only said; a miss is shown too. */}
        <Said key={said.tries}>
          <MixedText text={said.text} lang={plugin.code} />
        </Said>
      </p>
    </div>
  );
}
