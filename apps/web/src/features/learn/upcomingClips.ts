import type { LanguagePlugin, PromptWord, TeachingCard } from '@manabi/core';
import type { ClipOwner } from '../audio/speech';
import { audioOwner } from '../exercises/Heard';
import type { PlayerState } from './lessonPlayer';

/**
 * FR-130: the item's server clip plays when the card speaks what the clip speaks (a word's
 * reading, a kana, #315); any other spoken text (a kanji's reading) uses the device voice.
 */
export function cardClip(card: TeachingCard, spoken: string, plugin: LanguagePlugin) {
  return spoken !== '' && plugin.itemReading(card.item) === spoken
    ? ({ type: 'item', id: card.item.id } as const)
    : null;
}

/** FR-139: how many cards and exercises ahead have their clips fetched. */
const PRELOAD_AHEAD = 2;

/** FR-139 (#454): the clips of the cards and exercises up next, the soonest first. */
export function upcomingClips(
  { session, card, phase, queue }: PlayerState,
  plugin: LanguagePlugin | undefined,
): ClipOwner[] {
  if (!session || !plugin || !['intro', 'teaching', 'answering', 'feedback'].includes(phase)) {
    return [];
  }
  // A practice mode's cards (no section level) have no clips.
  const taught = 'teachingCards' in session && 'sectionLevel' in session ? session : null;
  const cards = taught?.teachingCards.slice(card, card + PRELOAD_AHEAD + 1) ?? [];
  const ofCards = cards.flatMap((c): (ClipOwner | null)[] => {
    const { spoken } = plugin.teachingCard(c.item, taught!.sectionLevel, {
      facet: c.facet,
      words: c.words,
    });
    return [
      cardClip(c, spoken, plugin),
      ...c.examples.map((e) => (e.sentenceId ? { type: 'sentence', id: e.sentenceId } : null)),
    ] as (ClipOwner | null)[];
  });
  const ofExercises = queue
    .slice(0, PRELOAD_AHEAD + 1)
    .flatMap((index): (ClipOwner | null | undefined)[] => {
      const exercise = session.exercises[index]!;
      const { audio, promptWord, pairs } = exercise.payload as {
        audio?: unknown;
        promptWord?: PromptWord;
        pairs?: { itemId?: number | null }[];
      };
      const items = [promptWord?.itemId, ...(pairs ?? []).map((pair) => pair.itemId)];
      return [
        audio ? audioOwner(audio) : null,
        ...items.map((id): ClipOwner | null => (id ? { type: 'item', id } : null)),
        exercise.answerClip,
      ];
    });
  return [...ofCards, ...ofExercises].filter((owner) => !!owner);
}
