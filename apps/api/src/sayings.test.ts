import { getExerciseType } from '@manabi/core';
import type {
  ChoicePayload,
  PracticeMode,
  PracticeModeContext,
  ReorderPayload,
  Saying,
} from '@manabi/core';
import { SAYINGS as JAPANESE } from '@manabi/lang-ja/src/sayingList';
import { SAYINGS as SPANISH } from '@manabi/lang-es/src/sayings';
import { SAYINGS as RUSSIAN } from '@manabi/lang-ru/src/sayingList';
import { languagePlugins } from './plugins';

// FR-267 (#604): what every language's list of sayings has to hold, and its sessions with it. Here
// because only an app may import every language.

function describeSayings(
  sayings: readonly Saying[],
  mode: PracticeMode,
  levels: readonly string[],
  contexts: readonly PracticeModeContext[],
): void {
  const repeated = (texts: readonly string[]) => texts.filter((t, i) => texts.indexOf(t) !== i);

  describe('the list', () => {
    it('has about 100 sayings, none of them twice', () => {
      expect(sayings.length).toBeGreaterThanOrEqual(95);
      expect(repeated(sayings.map((s) => s.text.toLowerCase()))).toEqual([]);
      expect(repeated(sayings.map((s) => s.meaning))).toEqual([]);
      expect(repeated(sayings.map((s) => s.situation))).toEqual([]);
    });

    it.each(sayings.map((s) => [s.text, s] as const))('%s is complete', (_, s) => {
      for (const text of [s.literal, s.meaning, s.idea, s.situation, s.source]) {
        expect(text).toMatch(/\S/);
        // No notation left in what learners read.
        expect(text).not.toMatch(/[[\]|]|\/\//);
      }
      for (const { text, tiles } of [s, s.example]) {
        expect(text).not.toMatch(/[[\]|]|\/\//);
        let at = 0;
        for (const tile of tiles) {
          at = text.indexOf(tile.surface, at);
          expect(at).toBeGreaterThanOrEqual(0);
          at += tile.surface.length;
        }
      }
      expect(['everyday', 'proverb', 'dated', 'rude']).toContain(s.use);
      expect(levels).toContain(s.level);
      expect(s.example.translation).toMatch(/\S/);
      // An option on a phone.
      expect(s.meaning.length).toBeLessThanOrEqual(75);
      expect(s.endingAt).toBeGreaterThan(0);
      expect(s.endingAt).toBeLessThan(s.text.length);
      // The situation does not say the answer.
      expect(s.situation.toLowerCase()).not.toContain(s.meaning.toLowerCase());
    });
  });

  describe('its sessions', () => {
    const byText = new Map(sayings.map((s) => [s.text, s]));
    const byMeaning = new Map(sayings.map((s) => [s.meaning, s]));

    it.each(contexts.map((c) => [JSON.stringify([c.levels, c.options.map((o) => o.id)]), c]))(
      'teach each saying, and no wrong option is right too: %s',
      (_, context) => {
        for (let i = 0; i < 40; i++) {
          const { exercises, cards } = mode.generate(10, context as PracticeModeContext);
          expect(exercises.length).toBeGreaterThan(0);
          const taught = cards.map((card) => byText.get(card.term)!);
          expect(new Set(taught).size).toBe(cards.length);
          for (const { type, payload } of exercises) {
            expect(getExerciseType(type)!.payloadSchema.safeParse(payload).error).toBeUndefined();
            if (type === 'reorder') {
              expect(taught).toContain(byText.get((payload as ReorderPayload).answer.text));
              continue;
            }
            const { prompt, options, correct } = payload as ChoicePayload;
            const texts = options.map((o) => o.text);
            const said = texts.map((t) => byText.get(t) ?? byMeaning.get(t));
            if (said.every((s) => s !== undefined)) {
              const right = said[correct]!;
              expect(taught).toContain(right);
              expect(said.filter((s) => s!.idea === right.idea)).toHaveLength(1);
              continue;
            }
            // "Finish the saying": one ending makes a saying with that idea.
            const start = /^Finish the saying that means ".*": (.*) …$/.exec(prompt)![1]!;
            const made = texts.map(
              (t) => byText.get(`${start}${t}`) ?? byText.get(`${start} ${t}`),
            );
            expect(taught).toContain(made[correct]);
            // More can (echar una mano, echar de menos): the meaning in the question decides.
            expect(made.filter((s) => s?.idea === made[correct]!.idea)).toHaveLength(1);
          }
        }
      },
    );
  });
}

const context = (levels: readonly string[], options: string[] = []): PracticeModeContext => ({
  levels,
  options: options.map((id) => ({ id, learned: true })),
  items: [],
});

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
/** `picks`: options to test, for a list with a picker. */
const LISTS: Record<string, { sayings: readonly Saying[]; levels: string[]; picks?: string[][] }> =
  {
    ja: { sayings: JAPANESE, levels: ['N5', 'N4', 'N3', 'N2', 'N1'] },
    es: { sayings: SPANISH, levels: CEFR, picks: [['wide'], ['MX'], ['ES', 'wide'], ['unsure']] },
    ru: { sayings: RUSSIAN, levels: CEFR },
  };

for (const [code, { sayings, levels, picks = [[]] }] of Object.entries(LISTS)) {
  describe(`the sayings of ${code}`, () => {
    const mode = languagePlugins.get(code).practiceModes!.find((m) => m.id === 'sayings')!;
    describeSayings(
      sayings,
      mode,
      levels,
      picks.flatMap((ids) => [context([], ids), context(levels, ids)]),
    );
  });
}
