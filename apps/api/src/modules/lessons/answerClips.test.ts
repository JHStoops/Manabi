import type { GeneratorContext, LanguagePlugin, SessionExercise } from '@manabi/core';
import { withAnswerClips } from './service';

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
