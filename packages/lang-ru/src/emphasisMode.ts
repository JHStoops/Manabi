import type { Item, PickPartPayload, PracticeMode } from '@manabi/core';
import { PICK_PART_TYPE, shuffle } from '@manabi/core';
import type { WordData } from './itemSchemas';
import { ACUTE, withoutStress } from './stress';
import { wordOf } from './words';

// FR-266: practice of the stress (ударение), which Russian spelling does not show. The learner
// picks the stressed vowel of words they have learned.

const VOWELS = /([аеиоуыэюя])/i;

// prettier-ignore
/** Words that dictionaries allow either of two stresses in. */
const EITHER: readonly string[] = [
  'высо́ко', 'высоко́', 'глубо́ко', 'глубоко́', 'и́наче', 'ина́че', 'инду́стрия', 'индустри́я',
  'ко́лледж', 'колле́дж', 'ма́ркетинг', 'марке́тинг', 'мы́шление', 'мышле́ние',
  'обеспе́чение', 'обеспече́ние', 'одновре́менно', 'одновреме́нно', 'одновре́менный', 'одновреме́нный',
  'пе́тля', 'петля́', 'ржа́веть', 'ржаве́ть', 'тво́рог', 'творо́г', 'уме́ньшить', 'уменьши́ть',
  'уме́ньшиться', 'уменьши́ться', 'фено́мен', 'феноме́н', 'широ́ко', 'широко́',
];

/** Where the stressed letter is in the word without its mark; -1 for none. */
const stressAt = (form: string) => form.normalize('NFC').indexOf(ACUTE) - 1;

/** The exercise for a word, or null when there is nothing to ask: one vowel, a ё, a phrase. */
export function emphasisPayload(word: WordData, itemId: number | null): PickPartPayload | null {
  const { written, stressed } = word;
  // Two stresses in one word (ко́е-что́) would make either answer half right.
  if (!stressed || stressed.split(ACUTE).length !== 2 || /[ё\s]/i.test(written)) return null;
  // Vowels are at the odd places of the split.
  const split = written.split(VOWELS);
  if (split.length < 5) return null;
  // The course's own stress first.
  const accepted = [
    ...new Set([stressed, ...EITHER.filter((form) => withoutStress(form) === written)]),
  ];
  const right = accepted.map(stressAt);
  const parts: PickPartPayload['parts'] = [];
  const correct: number[] = [];
  let at = 0;
  split.forEach((text, i) => {
    const vowel = i % 2 === 1;
    if (vowel && right.includes(at)) correct.push(parts.length);
    if (text) parts.push({ text, ...(vowel && { pick: true as const }) });
    at += text.length;
  });
  return {
    prompt: 'Which vowel is emphasized?',
    parts,
    correct,
    meaning: word.senses[0]!.meanings.slice(0, 3).join(', '),
    answer: {
      text: accepted.join(' or '),
      tiles: [{ surface: stressed, base: written, reading: stressed, itemId }],
    },
  };
}

const exerciseOf = (item: Item) => {
  const word = wordOf(item);
  const payload = word && emphasisPayload(word, item.id);
  return payload
    ? [{ type: PICK_PART_TYPE, payload, answerClip: { type: 'item' as const, id: item.id } }]
    : [];
};

export const emphasisMode: PracticeMode = {
  id: 'emphasis',
  title: 'Word emphasis',
  description: 'Click the vowel that is emphasized in words you have learned.',
  recommendedFrom: { levelCode: 'A1', unit: 4 },
  learnedItemTypes: ['word'],
  exercises: 15,
  // The learner has learned every word, so there is nothing to teach first.
  generate: (count, context) => ({
    exercises: shuffle((context?.items ?? []).flatMap(({ item }) => exerciseOf(item))).slice(
      0,
      count,
    ),
    cards: [],
  }),
};
