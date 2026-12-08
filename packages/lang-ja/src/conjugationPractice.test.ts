import type { ConjugatePayload, Item, PracticeModeContext } from '@manabi/core';
import { getExerciseType, gradeResponse } from '@manabi/core';
import { CONJUGATION_FORMS, FORM_LABELS } from './conjugate';
import { conjugationMode } from './conjugationPractice';
import { questionKey } from './generators';
import japanese from './index';

// FR-249 (#289), FR-043, FR-090: Japanese conjugation practice.

const wordItem = (
  id: number,
  written: string,
  reading: string,
  pos: string,
  ...meanings: string[]
) =>
  ({
    id,
    key: `ja:word:${id}`,
    type: 'word',
    data: { written, reading, senses: [{ partsOfSpeech: [pos], meanings }] },
    overrides: {},
  }) as unknown as Item;
const owned = (item: Item, learned = true) => ({ item, learned });
const all = CONJUGATION_FORMS.map((id) => ({ id, learned: true }));
const ctx = (
  items: PracticeModeContext['items'],
  options: PracticeModeContext['options'] = all,
): PracticeModeContext => ({ options, items });
const payloads = (c?: PracticeModeContext, count = 10) =>
  conjugationMode.generate(count, c).exercises.map((e) => e.payload as ConjugatePayload);
const correct = (p: ConjugatePayload) => p.accept.map((a) => a.text);

describe('conjugation practice mode', () => {
  it('is listed by the plugin, with one option per exposed form', () => {
    expect(japanese.practiceModes).toContain(conjugationMode);
    expect(conjugationMode.id).toBe('conjugation');
    expect(conjugationMode.options!.map((o) => o.id)).toEqual([...CONJUGATION_FORMS]);
    expect(conjugationMode.options!.map((o) => o.label)).toEqual(
      CONJUGATION_FORMS.map((f) => FORM_LABELS[f]),
    );
    for (const o of conjugationMode.options!) {
      expect(o.itemTypes).toEqual(['word']);
      expect(o.id).toMatch(/^[A-Za-z0-9_-]+$/);
    }
  });

  it('generates 10 EX-10 exercises that the core grader accepts, for every form and irregular', () => {
    const type = getExerciseType('conjugate')!;
    for (const form of CONJUGATION_FORMS) {
      const { exercises } = conjugationMode.generate(40, ctx([], [{ id: form, learned: true }]));
      expect(exercises).toHaveLength(40);
      for (const e of exercises) {
        expect(e.type).toBe('conjugate');
        const p = e.payload as ConjugatePayload;
        expect(p.prompt).toBe(FORM_LABELS[form]);
        expect(type.payloadSchema.safeParse(p).success).toBe(true);
        const right = gradeResponse(e, { attempts: [p.accept[0]!.text] }, japanese);
        expect(right).toBeTruthy();
      }
    }
  });

  it('conjugates the irregulars: する, 来る, 行く and ある, and the adjectives', () => {
    // Each example word shows up with each of its forms over many sessions.
    const seen = new Map<string, string[]>();
    for (let n = 0; n < 200; n++) {
      for (const p of payloads(undefined, 10)) seen.set(`${p.word}|${p.prompt}`, correct(p));
    }
    const answer = (word: string, form: (typeof CONJUGATION_FORMS)[number]) =>
      seen.get(`${word}|${FORM_LABELS[form]}`);
    expect(answer('行く', 'te')).toEqual(['行って', 'いって']);
    expect(answer('行く', 'ta')).toEqual(['行った', 'いった']);
    expect(answer('する', 'te')).toEqual(['して']);
    expect(answer('する', 'masu')).toEqual(['します']);
    expect(answer('来る', 'te')).toEqual(['来て', 'きて']);
    expect(answer('来る', 'nai')).toEqual(['来ない', 'こない']);
    expect(answer('ある', 'nai')).toEqual(['ない']);
    expect(answer('いい', 'nai')).toEqual(['よくない']);
    expect(answer('高い', 'ta')).toEqual(['高かった', 'たかかった']);
    expect(answer('静か', 'te')).toEqual(['静かで', 'しずかで']);
    expect(answer('買う', 'te')).toEqual(['買って', 'かって']);
  });

  it('names a word class irregular only for the forms that break its regular class', () => {
    // 8 learned copies fill the pool, so no example words are mixed in.
    const rule = (item: Item, form: (typeof CONJUGATION_FORMS)[number]) =>
      payloads(
        ctx(
          Array.from({ length: 8 }, () => owned(item)),
          [{ id: form, learned: true }],
        ),
        1,
      )[0]!.rule;
    const go = wordItem(1, '行く', 'いく', 'v5k-s', 'to go');
    expect(rule(go, 'masu')).toMatch(/^う-verb: /);
    expect(rule(go, 'te')).toMatch(/^irregular: /);
    const come = wordItem(2, '来る', 'くる', 'vk', 'to come');
    for (const form of CONJUGATION_FORMS) expect(rule(come, form)).toMatch(/^irregular: /);
  });

  it('gives adjectives no polite form: only verbs when ます is the only form picked', () => {
    const only = ctx([], [{ id: 'masu', learned: true }]);
    for (let n = 0; n < 30; n++) {
      for (const p of payloads(only)) expect(p.accept[0]!.text).toMatch(/ます$/);
    }
  });

  it('works without a context: every form is picked, with example words and all cards', () => {
    const { exercises, cards } = conjugationMode.generate(10);
    expect(exercises).toHaveLength(10);
    // 10 exercises over 7 forms: every form at least once.
    const prompts = new Set(exercises.map((e) => (e.payload as ConjugatePayload).prompt));
    expect(prompts.size).toBe(7);
    expect(cards.map((c) => c.term)).toEqual(
      expect.arrayContaining(CONJUGATION_FORMS.map((f) => FORM_LABELS[f])),
    );
    expect(cards).toHaveLength(7);
    expect(conjugationMode.generate(0)).toMatchObject({ exercises: [] });
  });

  it('uses only the learned words when the learner has enough, with no meaning shown', () => {
    const learned = Array.from({ length: 8 }, (_, i) =>
      owned(wordItem(i + 1, '飲む', 'のむ', 'v5m', 'to drink')),
    );
    const unlearned = owned(wordItem(99, '眠る', 'ねむる', 'v5r', 'to sleep'), false);
    for (let n = 0; n < 20; n++) {
      for (const p of payloads(ctx([...learned, unlearned]))) {
        expect(p.word).toBe('飲む');
        expect(p.meaning).toBeUndefined();
        expect(p.accept[0]!.tiles[0]!.itemId).toBeGreaterThan(0);
        expect(p.accept[0]!.tiles[0]!.itemId).not.toBe(99);
      }
    }
  });

  it('tops up with unlearned words, shown with up to 3 meanings, when too few are learned', () => {
    const learned = owned(wordItem(1, '書く', 'かく', 'v5k', 'to write'));
    const unlearned = owned(
      wordItem(2, '眠る', 'ねむる', 'v5r', 'to sleep', 'to doze', 'to nap', 'to rest'),
      false,
    );
    const seen = Array.from({ length: 30 }, () => payloads(ctx([learned, unlearned]))).flat();
    expect(seen.find((p) => p.word === '書く')!.meaning).toBeUndefined();
    const sleeping = seen.find((p) => p.word === '眠る')!;
    expect(sleeping.meaning).toBe('to sleep, to doze, to nap');
    expect(sleeping.accept[0]!.tiles[0]!.itemId).toBe(2);
    // The example words fill the rest: no item id.
    expect(seen.some((p) => p.accept[0]!.tiles[0]!.itemId === null)).toBe(true);
  });

  it('skips items that are not conjugable words, falling back to the examples', () => {
    const noun = owned(wordItem(1, '水', 'みず', 'n', 'water'));
    const kanji = owned({ ...wordItem(2, '水', 'みず', 'n', 'water'), type: 'kanji' } as Item);
    const broken = owned({
      ...wordItem(3, 'x', 'みず', 'v1', 'x'),
      data: { written: 'x' },
    } as Item);
    for (const p of payloads(ctx([noun, kanji, broken]))) {
      expect(p.accept[0]!.tiles[0]!.itemId).toBeNull();
    }
  });

  it('uses the example verbs for a form an adjective-only pool lacks', () => {
    const adj = owned(wordItem(1, '高い', 'たかい', 'adj-i', 'expensive'));
    const exercises = payloads(ctx([adj], [{ id: 'masu', learned: true }]));
    for (const p of exercises) {
      expect(p.word).not.toBe('高い');
      expect(p.accept[0]!.text).toMatch(/ます$/);
    }
  });

  it('asks the example verbs for ます when the learned pool is all adjectives and ます is picked too', () => {
    const adjectives = Array.from({ length: 8 }, (_, i) =>
      owned(wordItem(i + 1, '高い', 'たかい', 'adj-i', 'x')),
    );
    const picks = [
      { id: 'masu', learned: true },
      { id: 'te', learned: true },
    ];
    const seen = Array.from({ length: 10 }, () => payloads(ctx(adjectives, picks))).flat();
    const masu = seen.filter((p) => p.prompt === FORM_LABELS.masu);
    expect(masu.length).toBeGreaterThan(0);
    expect(masu.every((p) => p.word !== '高い' && p.accept[0]!.tiles[0]!.itemId === null)).toBe(
      true,
    );
    expect(seen.some((p) => p.prompt === FORM_LABELS.te && p.word === '高い')).toBe(true);
  });

  it('teaches a formation table for each picked form not learned, none for learned ones', () => {
    const { cards } = conjugationMode.generate(
      10,
      ctx(
        [],
        [
          { id: 'te', learned: false },
          { id: 'ta', learned: true },
          { id: 'nai', learned: false },
        ],
      ),
    );
    expect(cards.map((c) => c.term)).toEqual([FORM_LABELS.te, FORM_LABELS.nai]);
    const te = cards[0]!;
    expect(te).toMatchObject({ reading: null, meaning: null, spoken: '' });
    const rows = te.formation!;
    // One row per rule, with irregulars named and 行く's own rule shown.
    expect(rows).toContainEqual({
      wordType: 'る-verb',
      form: 'る → て',
      example: '食べる → 食べて (たべて)',
    });
    expect(rows).toContainEqual({
      wordType: 'う-verb',
      form: 'う → って',
      example: '買う → 買って (かって)',
    });
    expect(rows).toContainEqual({
      wordType: 'う-verb',
      form: 'む → んで',
      example: '飲む → 飲んで (のんで)',
    });
    expect(rows).toContainEqual({
      wordType: 'irregular',
      form: 'く → って',
      example: '行く → 行って (いって)',
    });
    expect(rows).toContainEqual({
      wordType: 'する-verb',
      form: 'する → して',
      example: 'する → して',
    });
    // A rule an earlier word showed is not repeated: 書く's rule is く → いて, 行く's く → って.
    expect(rows.filter((r) => r.form === 'く → いて')).toHaveLength(1);
    expect(rows).toContainEqual({
      wordType: 'な-adjective',
      form: '+ で',
      example: '静か → 静かで (しずかで)',
    });
    expect(new Set(rows.map((r) => r.form)).size).toBe(rows.length);
  });

  it('shows the rule after a wrong answer, and the unlearned word meaning in the payload', () => {
    const [p] = payloads(ctx([], [{ id: 'te', learned: true }]), 1);
    expect(p!.rule).toMatch(/^[^:]+: .+/);
    const [e] = conjugationMode.generate(1, ctx([], [{ id: 'te', learned: true }])).exercises;
    const graded = gradeResponse(e!, { attempts: ['wrong', 'wrong'] }, japanese);
    expect(JSON.stringify(graded)).toContain((e!.payload as ConjugatePayload).rule!);
  });

  it('drops unknown option ids from the pick', () => {
    const { exercises, cards } = conjugationMode.generate(
      4,
      ctx(
        [],
        [
          { id: 'bogus', learned: false },
          { id: 'te', learned: false },
        ],
      ),
    );
    expect(exercises.every((e) => (e.payload as ConjugatePayload).prompt === FORM_LABELS.te)).toBe(
      true,
    );
    expect(cards).toHaveLength(1);
  });
});

describe('conjugation session repeats (FR-246)', () => {
  it('does not repeat a word and form in a session when the pool allows', () => {
    for (let i = 0; i < 100; i++) {
      const keys = conjugationMode
        .generate(
          6,
          ctx(
            [],
            [
              { id: 'te', learned: true },
              { id: 'masu', learned: true },
            ],
          ),
        )
        .exercises.map(questionKey);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});
