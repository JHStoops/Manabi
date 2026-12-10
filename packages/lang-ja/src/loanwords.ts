import type {
  ChoicePayload,
  Exercise,
  PracticeMode,
  TeachingCardFields,
  TypedAnswerPayload,
} from '@manabi/core';
import { toHiragana } from './answer';
import { shuffled } from './generators';
import { LOANWORDS } from './loanwordList';
import type { Loanword } from './loanwordList';

// #425, FR-255: loanwords from English (外来語), a Japanese practice mode (FR-246). A session
// practises WORDS_PER_SESSION words, each in two different exercise kinds, so a beyond session
// shows at most that many teaching cards (FR-041).

export const WORDS_PER_SESSION = 5;

/** English compared as the answer check does it: case, apostrophes, punctuation and spaces. */
const key = (english: string) =>
  english
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
/** Spaces and hyphens dropped too: "salary man" and "salaryman" are one answer. */
const compact = (english: string) => key(english).replace(/ /g, '');

/** The English a "write it in katakana" prompt names: the source word for a false friend. */
export const promptTerm = (word: Loanword) => word.from ?? word.meanings[0]!;

/** Whether two words share an accepted meaning, so neither may be a distractor for the other. */
const overlap = (a: Loanword, b: Loanword) =>
  a.meanings.some((m) => b.meanings.some((n) => key(m) === key(n)));

/** Every katakana spelling of every word that may answer "write `term` in katakana". */
export function katakanaFor(term: string): string[] {
  const words = LOANWORDS.filter(
    (w) => key(promptTerm(w)) === key(term) || w.meanings.some((m) => key(m) === key(term)),
  );
  return [...new Set(words.flatMap((w) => [w.kana, ...w.variants]))];
}

/** Up to 3 words of `word`'s category that share no meaning with it, at random. */
function distractors(word: Loanword): Loanword[] {
  const same = LOANWORDS.filter(
    (w) => w.category === word.category && w.kana !== word.kana && !overlap(w, word),
  );
  return shuffled(same).slice(0, 3);
}

const typed = (prompt: string, answers: readonly string[], base: boolean): Exercise => {
  const payload: TypedAnswerPayload = {
    prompt,
    answerLanguage: base ? 'base' : 'target',
    accept: answers.map((text) => ({ text, tiles: [] })),
  };
  return { type: 'typed_answer', payload };
};

const choice = (prompt: string, correct: string, wrong: readonly string[]): Exercise => {
  const options = shuffled([correct, ...wrong]);
  const payload: ChoicePayload = {
    prompt,
    options: options.map((text) => ({ text })),
    correct: options.indexOf(correct),
  };
  return { type: 'choice', payload };
};

/** EX-04: "What does コーヒー mean?" → coffee; any accepted meaning is right. */
const typeMeaning = (word: Loanword) => typed(`What does ${word.kana} mean?`, word.meanings, true);

/**
 * EX-04: "Write "coffee" in katakana" → コーヒー (romaji input is accepted, FR-142). Any word with
 * that meaning is right too (パソコン for "computer"). A false friend names its English source.
 */
function typeKatakana(word: Loanword): Exercise {
  const prompt = word.from
    ? `Write in katakana: the word made from "${word.from}" (it means "${word.meanings[0]}")`
    : `Write "${word.meanings[0]}" in katakana`;
  return typed(prompt, katakanaFor(promptTerm(word)), false);
}

/**
 * EX-01: "Choose the meaning of マンション". A false friend's English source is a distractor, so
 * the trap is taught (mansion is wrong).
 */
function chooseMeaning(word: Loanword): Exercise {
  const right = word.meanings[0]!;
  const trap =
    word.from && !word.meanings.some((m) => compact(m) === compact(word.from!)) ? [word.from] : [];
  const others = distractors(word).map((w) => w.meanings[0]!);
  return choice(`Choose the meaning of ${word.kana}`, right, [...trap, ...others].slice(0, 3));
}

/** EX-01: "Which word means "coffee"?" against three katakana words of the same category. */
const chooseKatakana = (word: Loanword) =>
  choice(
    `Which word means "${word.meanings[0]}"?`,
    word.kana,
    distractors(word).map((w) => w.kana),
  );

const EXERCISES = [typeMeaning, typeKatakana, chooseMeaning, chooseKatakana] as const;

/** FR-041: the word's card; its reading is the kana in hiragana, the script learners meet first. */
export function loanwordCard(word: Loanword): TeachingCardFields {
  const meaning = word.meanings.slice(0, 3).join(', ');
  return {
    term: word.kana,
    reading: toHiragana(word.kana),
    meaning: word.from ? `${meaning} (made from English "${word.from}")` : meaning,
    spoken: word.kana,
  };
}

/** #425, FR-255: loanwords from English, a Japanese practice mode (FR-246). */
export const loanwordsMode: PracticeMode = {
  id: 'loanwords',
  title: 'Loanwords from English (外来語)',
  description: `Katakana words that came from English, ${LOANWORDS.length} of them: コーヒー, パソコン, and false friends like マンション (a condominium, not a mansion).`,
  // Every loanword is written in katakana, so the mode is recommended once the last katakana unit
  // of the Kana section is reached.
  recommendedFrom: { levelCode: 'kana', unit: 10 },
  generate: (count) => {
    const words = shuffled(LOANWORDS).slice(0, WORDS_PER_SESSION);
    // Each word in different exercise kinds (its own random order), then the order mixed.
    const kinds = words.map(() => shuffled(EXERCISES));
    const exercises = Array.from({ length: count }, (_, i) => {
      const w = i % words.length;
      return kinds[w]![Math.floor(i / words.length) % EXERCISES.length]!(words[w]!);
    });
    return { exercises: shuffled(exercises), cards: words.map(loanwordCard) };
  },
};
