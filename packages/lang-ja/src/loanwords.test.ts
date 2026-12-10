import type { ChoicePayload, Exercise, TypedAnswerPayload } from '@manabi/core';
import { getExerciseType, gradeResponse } from '@manabi/core';
import japanese from './index';
import { LOANWORDS } from './loanwordList';
import {
  WORDS_PER_SESSION,
  katakanaFor,
  loanwordCard,
  loanwordsMode,
  promptTerm,
} from './loanwords';

// #425, FR-255: loanwords from English (外来語).

const KATAKANA = /^[ァ-ヶー]+$/u;
const lower = (s: string) => s.toLowerCase();

describe('loanword list', () => {
  it('is a large collection with every category well stocked', () => {
    expect(LOANWORDS.length).toBeGreaterThanOrEqual(400);
    const counts = new Map<string, number>();
    for (const w of LOANWORDS) counts.set(w.category, (counts.get(w.category) ?? 0) + 1);
    // Choice distractors come from the word's category: at least 3 others are needed.
    for (const n of counts.values()) expect(n).toBeGreaterThanOrEqual(20);
  });

  it('writes every word and variant in katakana, each once', () => {
    const spellings = LOANWORDS.flatMap((w) => [w.kana, ...w.variants]);
    for (const s of spellings) expect(s).toMatch(KATAKANA);
    expect(new Set(spellings).size).toBe(spellings.length);
  });

  it('gives every word an English meaning, no duplicates within a word', () => {
    for (const w of LOANWORDS) {
      expect(w.meanings.length).toBeGreaterThan(0);
      expect(new Set(w.meanings.map(lower)).size).toBe(w.meanings.length);
      for (const m of w.meanings) expect(m).toMatch(/^[a-z0-9][a-z0-9 '’-]*$/i);
    }
  });

  it('names a distinct English term in each katakana prompt', () => {
    const terms = LOANWORDS.map((w) => lower(promptTerm(w)));
    expect(new Set(terms).size).toBe(terms.length);
  });

  it('keeps false friends in their own category with a source that differs from the meaning', () => {
    const falseFriends = LOANWORDS.filter((w) => w.from !== null);
    expect(falseFriends.length).toBeGreaterThanOrEqual(40);
    for (const w of falseFriends) expect(w.category).toBe('falseFriends');
    const mansion = LOANWORDS.find((w) => w.kana === 'マンション')!;
    expect(mansion.from).toBe('mansion');
    expect(mansion.meanings).not.toContain('mansion');
  });
});

describe('katakanaFor', () => {
  it('accepts every word with that meaning and its variants', () => {
    expect(katakanaFor('coffee')).toEqual(['コーヒー']);
    expect(katakanaFor('computer')).toEqual(
      expect.arrayContaining(['コンピューター', 'コンピュータ', 'パソコン']),
    );
    expect(katakanaFor('mansion')).toEqual(['マンション']);
    expect(katakanaFor('Air Conditioner')).toEqual(
      expect.arrayContaining(['エアコン', 'クーラー']),
    );
  });
});

describe('loanwords practice mode', () => {
  const sessions = Array.from({ length: 200 }, () => loanwordsMode.generate(10));
  const exercises = sessions.flatMap((s) => s.exercises);
  const grade = (e: Exercise, answer: unknown) =>
    gradeResponse(e, { attempts: [answer] }, japanese).result;

  it('is listed by the plugin, recommended after the katakana units', () => {
    expect(japanese.practiceModes).toContain(loanwordsMode);
    expect(loanwordsMode.id).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(loanwordsMode.recommendedFrom).toEqual({ levelCode: 'kana', unit: 10 });
  });

  it('makes 10 valid exercises on 5 words, each word with a card and no repeated kind', () => {
    for (const { exercises: list, cards } of sessions) {
      expect(list).toHaveLength(10);
      expect(cards).toHaveLength(WORDS_PER_SESSION);
      for (const e of list) {
        expect(getExerciseType(e.type)!.payloadSchema.safeParse(e.payload).success).toBe(true);
      }
      const prompts = list.map((e) => (e.payload as { prompt: string }).prompt);
      expect(new Set(prompts).size).toBe(10);
    }
  });

  it('uses all four kinds of exercise', () => {
    const prompts = exercises.map((e) => (e.payload as { prompt: string }).prompt);
    expect(prompts.some((p) => p.startsWith('What does'))).toBe(true);
    expect(prompts.some((p) => p.includes('in katakana'))).toBe(true);
    expect(prompts.some((p) => p.startsWith('Choose the meaning'))).toBe(true);
    expect(prompts.some((p) => p.startsWith('Which word means'))).toBe(true);
  });

  it('grades its own answers right and a blank wrong', () => {
    for (const e of exercises) {
      if (e.type === 'choice') {
        const p = e.payload as ChoicePayload;
        expect(p.options).toHaveLength(4);
        expect(new Set(p.options.map((o) => o.text)).size).toBe(4);
        expect(grade(e, p.correct)).toBe('correct');
        expect(grade(e, (p.correct + 1) % 4)).toBe('wrong');
      } else {
        const p = e.payload as TypedAnswerPayload;
        for (const a of p.accept) expect(grade(e, a.text)).toBe('correct');
        expect(grade(e, '')).toBe('wrong');
      }
    }
  });

  it('never offers a distractor that shares a meaning with the answer', () => {
    for (const e of exercises.filter((x) => x.type === 'choice')) {
      const p = e.payload as ChoicePayload;
      const right = p.options[p.correct]!.text;
      const word = LOANWORDS.find((w) => w.kana === right || w.meanings[0] === right)!;
      const wrong = p.options.filter((_, i) => i !== p.correct).map((o) => o.text);
      for (const text of wrong) {
        expect(word.meanings.map(lower)).not.toContain(lower(text));
        const other = LOANWORDS.find((w) => w.kana === text);
        if (other) expect(other.meanings.some((m) => word.meanings.includes(m))).toBe(false);
      }
    }
  });

  it('accepts romaji and English answers the way learners type them', () => {
    const write = (term: string) =>
      ({
        type: 'typed_answer',
        payload: {
          prompt: 'p',
          answerLanguage: 'target',
          accept: katakanaFor(term).map((text) => ({ text, tiles: [] })),
        },
      }) as Exercise;
    expect(grade(write('coffee'), 'koohii')).toBe('correct');
    expect(grade(write('computer'), 'pasokon')).toBe('correct');
    const meaning = {
      type: 'typed_answer',
      payload: {
        prompt: 'What does マンション mean?',
        answerLanguage: 'base',
        accept: LOANWORDS.find((w) => w.kana === 'マンション')!.meanings.map((text) => ({
          text,
          tiles: [],
        })),
      },
    } as Exercise;
    expect(grade(meaning, 'An apartment building')).toBe('correct');
    expect(grade(meaning, 'mansion')).toBe('wrong');
  });

  it('sets the English source of a false friend as a trap in its meaning choice', () => {
    const traps = exercises.filter(
      (e) => (e.payload as ChoicePayload).prompt === 'Choose the meaning of マンション',
    );
    for (const e of traps) {
      const p = e.payload as ChoicePayload;
      expect(p.options.map((o) => o.text)).toContain('mansion');
      expect(p.options[p.correct]!.text).toBe('condominium');
    }
  });

  it('teaches each word on a card with its hiragana reading and, for a false friend, its source', () => {
    const coffee = LOANWORDS.find((w) => w.kana === 'コーヒー')!;
    expect(loanwordCard(coffee)).toEqual({
      term: 'コーヒー',
      reading: 'こーひー',
      meaning: 'coffee',
      spoken: 'コーヒー',
    });
    const claim = LOANWORDS.find((w) => w.kana === 'クレーム')!;
    expect(loanwordCard(claim).meaning).toBe('complaint (made from English "claim")');
  });
});
