import type { GeneratorContext, LanguagePlugin, SessionExercise } from '@manabi/core';
import { withAnswerClips } from './service';
import { exerciseKey, withoutWrongWords } from './exercises';

// FR-130 (#322): clips for exercises a generator did not make; derived, never stored.

const context: GeneratorContext = { sectionLevel: 'N5', taughtItems: [], sentences: [] };
const clip = { type: 'item', id: 7 } as const;
const plugin = (answerClip?: LanguagePlugin['answerClip']) =>
  ({ answerClip }) as unknown as LanguagePlugin;
const pin = (): SessionExercise => ({ type: 'typed_answer', payload: { prompt: 'p' } });

describe('withAnswerClips', () => {
  it("gives an exercise the plugin's clip, in place", () => {
    const e = pin();
    expect(
      withAnswerClips(
        plugin(() => clip),
        context,
        [e],
      )[0],
    ).toBe(e);
    expect(e).toEqual({ ...pin(), answerClip: clip });
  });

  it('keeps the clip a generator named, and adds none when the plugin has no hook or no clip', () => {
    const generated: SessionExercise = { ...pin(), answerClip: { type: 'sentence', id: 1 } };
    const ask = jest.fn(() => clip);
    expect(withAnswerClips(plugin(ask), context, [generated])).toEqual([generated]);
    expect(ask).not.toHaveBeenCalled();
    expect(withAnswerClips(plugin(), context, [pin()])).toEqual([pin()]);
    expect(
      withAnswerClips(
        plugin(() => undefined),
        context,
        [pin()],
      ),
    ).toEqual([pin()]);
  });
});

// FR-144: wrong words for a typed sentence's word bank, in learner sessions only.
describe('wrong words', () => {
  const tile = (surface: string) => ({ surface, base: surface, reading: surface, itemId: 1 });
  const answer = [tile('a'), tile('b')];
  const sentence = (tokens: ReturnType<typeof tile>[]) =>
    ({ id: 1, text: 't', tokens, translation: 't', grammar: [] }) as never;
  const ctx = { ...context, sentences: [sentence([tile('c'), tile('d'), tile('e')])] };
  const words = {
    tokenize: ({ tiles }: { tiles: unknown[] }) => tiles,
    checkAnswer: (given: string, accept: { text: string }[]) => ({
      result: accept.some((a) => a.text === given) ? 'correct' : 'wrong',
    }),
  } as unknown as LanguagePlugin;
  const typed = (): SessionExercise => ({
    type: 'typed_answer',
    payload: { prompt: 'p', answerLanguage: 'target', accept: [{ text: 'a b', tiles: answer }] },
  });

  it('adds them to a typed sentence exercise, and keeps ones already there', () => {
    const [e] = withAnswerClips(words, ctx, [typed()]);
    const added = (e!.payload as { wrongWords: unknown[] }).wrongWords;
    expect(added).toHaveLength(3);
    const kept = typed();
    (kept.payload as { wrongWords?: unknown }).wrongWords = [tile('z')];
    withAnswerClips(words, ctx, [kept]);
    expect((kept.payload as { wrongWords: unknown[] }).wrongWords).toEqual([tile('z')]);
  });

  it('leaves none for the lesson editor to pin', () => {
    const [e] = withoutWrongWords(withAnswerClips(words, ctx, [typed()]));
    expect(e!.payload).not.toHaveProperty('wrongWords');
  });

  it('dedupes by a key that ignores them, without touching the exercise', () => {
    const [a] = withAnswerClips(words, ctx, [typed()]);
    const [b] = withAnswerClips(words, ctx, [typed()]);
    (b!.payload as { wrongWords: unknown[] }).wrongWords = [tile('z')];
    expect(exerciseKey(a!)).toBe(exerciseKey(b!));
    expect(b!.payload).toHaveProperty('wrongWords');
  });
});
