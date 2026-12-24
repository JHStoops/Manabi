import type { ChoicePayload } from './exercises/choice';
import type { ReorderPayload } from './exercises/reorder';
import { getExerciseType } from './exerciseRegistry';
import type { PracticeMode, PracticeModeContext } from './languagePlugin';
import type { Saying } from './sayings';

/**
 * FR-267: what every language's list of sayings has to hold, and its sessions with it. Shared by the
 * plugins' tests; not exported from the package.
 */
export function describeSayings(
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
            // "Finish the saying": exactly one ending makes a saying.
            const start = /^Finish the saying that means ".*": (.*) …$/.exec(prompt)![1]!;
            const made = texts.map(
              (t) => byText.get(`${start}${t}`) ?? byText.get(`${start} ${t}`),
            );
            expect(taught).toContain(made[correct]);
            expect(made.filter(Boolean)).toHaveLength(1);
          }
        }
      },
    );
  });
}
