import type { ContentPack, PackStory } from '@manabi/core';

/** FR-253: a two-paragraph, three-sentence story of the ja-en fixture pack, with two questions. */
export const WATER_STORY: PackStory = {
  key: 'ja-en:story:water',
  title: 'Water',
  icon: '💧',
  recommendedFrom: 'ja-en:n5:ordering',
  credit: { source: 'Manabi', licence: 'CC0', url: 'https://example.com/water' },
  paragraphs: [
    [
      {
        text: '水です。',
        translation: 'It is water.',
        tiles: [
          { surface: '水', base: '水', reading: 'みず', item: 'ja:word:水:みず' },
          { surface: 'です', base: 'です', reading: 'です' },
        ],
        grammar: [],
      },
      {
        text: '水をください。',
        translation: 'Water, please.',
        tiles: [
          { surface: '水', base: '水', reading: 'みず', item: 'ja:word:水:みず' },
          { surface: 'を', base: 'を', reading: 'を' },
          { surface: 'ください', base: 'くださる', reading: 'ください' },
        ],
        grammar: ['ja:grammar:wo-kudasai'],
      },
    ],
    [
      {
        text: 'ありがとう。',
        translation: 'Thank you.',
        tiles: [{ surface: 'ありがとう', base: 'ありがとう', reading: 'ありがとう' }],
        grammar: [],
      },
    ],
  ],
  questions: [
    { prompt: 'What does the speaker ask for?', answer: 'Water', wrong: ['Tea', 'Rice', 'Milk'] },
    {
      prompt: 'What does the speaker say at the end?',
      answer: 'Thanks',
      wrong: ['No', 'Hi', 'Bye'],
    },
  ],
};

/** The fixture pack with the water story (and, optionally, edits to it). */
export const withStory = (pack: ContentPack, story: Partial<PackStory> = {}): ContentPack => ({
  ...pack,
  stories: [{ ...WATER_STORY, ...story }],
});
