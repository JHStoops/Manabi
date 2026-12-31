import { UnknownLanguagePluginError, createLanguagePluginRegistry } from '@manabi/core';
import { checkAnswer, normalizeAnswer } from './answer';
import japanese from './index';

describe('japanese language plugin', () => {
  it('identifies itself as Japanese with its writing systems', () => {
    expect(japanese.code).toBe('ja');
    expect(japanese.name).toBe('Japanese');
    expect(japanese.scripts).toEqual([
      { id: 'hiragana', readingsAbove: false },
      { id: 'katakana', readingsAbove: false },
      { id: 'kanji', readingsAbove: true },
    ]);
  });

  it('enables every optional feature (FR-241)', () => {
    expect(japanese.features).toEqual({
      characterStudy: true,
      strokeDrawing: true,
      readingAnnotations: true,
      inputConversion: true,
    });
  });

  it('sends Kokoro jf_alpha the kana reading (FR-136)', () => {
    expect(japanese.ttsVoice).toEqual({
      provider: 'kokoro',
      voices: ['jf_alpha', 'jf_tebukuro'],
      providerLanguage: 'j',
      locale: 'ja-JP',
      input: 'reading',
    });
  });

  it('declares the kuromoji-ipadic analyzer (FR-238)', () => {
    expect(japanese.analyzer).toBe('kuromoji-ipadic');
  });

  it('takes example sentences of 15 characters with no Latin letters (FR-235)', () => {
    const rules = japanese.exampleSentences!;
    expect(rules.lengthOf('はい、 そうです。♪')).toBe(7);
    expect(rules.suits('シャツを買いました。', [])).toBe(true);
    expect(rules.suits('Tシャツを買いました。', [])).toBe(false);
  });

  it('checks answers with the answer module (FR-143)', () => {
    expect(japanese.normalizeAnswer).toBe(normalizeAnswer);
    expect(japanese.checkAnswer).toBe(checkAnswer);
  });

  it('generates choice, match pairs, reading in context, conjugate, word bank, fill the blank, reorder, typed answer, stroke trace, draw from memory, listen and choose and dictation exercises (FR-049, FR-057, FR-045)', () => {
    expect(Object.keys(japanese.generators).sort()).toEqual([
      'choice',
      'conjugate',
      'dictation',
      'draw_memory',
      'fill_blank',
      'listen_choose',
      'match_pairs',
      'reading_in_context',
      'reorder',
      'stroke_trace',
      'typed_answer',
      'word_bank',
    ]);
  });
});

describe('plugin registry with lang-ja', () => {
  const registry = createLanguagePluginRegistry([japanese]);

  it('returns lang-ja for "ja" and for a course naming it', () => {
    expect(registry.get('ja')).toBe(japanese);
    expect(registry.forCourse({ plugin: 'ja' })).toBe(japanese);
  });

  it('throws a typed error for an unknown code', () => {
    expect(() => registry.get('zh')).toThrow(UnknownLanguagePluginError);
  });
});
