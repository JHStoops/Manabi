import {
  STORY_MAX_QUESTIONS,
  packStoryQuestionSchema,
  packStorySchema,
  storyProgressRequestSchema,
  storyStateSchema,
} from './index';
import { describeSchema } from './testCases';

// FR-253: story pack files and the story session state.

const sentence = {
  text: '水です。',
  translation: 'It is water.',
  tiles: [{ surface: '水', base: '水', reading: 'みず', item: 'ja:word:水:みず' }],
};
const question = { prompt: 'What is it?', answer: 'Water', wrong: ['Fire', 'Tea', 'Rice'] };
const story = {
  key: 'ja-en:story:water',
  title: 'Water',
  recommendedFrom: 'ja-en:n5:ordering',
  credit: { source: 'Manabi', licence: 'CC0' },
  paragraphs: [[sentence]],
};

describeSchema(
  'packStorySchema',
  packStorySchema,
  [
    ['a story without questions', story],
    [
      'a story with an icon, a credit url and questions',
      {
        ...story,
        icon: '💧',
        credit: { ...story.credit, url: 'https://example.com/water' },
        questions: [question],
      },
    ],
    ['the most questions', { ...story, questions: Array(STORY_MAX_QUESTIONS).fill(question) }],
  ],
  [
    ['no paragraphs', { ...story, paragraphs: [] }],
    ['an empty paragraph', { ...story, paragraphs: [[]] }],
    ['a sentence without tiles', { ...story, paragraphs: [[{ ...sentence, tiles: [] }]] }],
    ['too many questions', { ...story, questions: Array(STORY_MAX_QUESTIONS + 1).fill(question) }],
    ['no credit', { ...story, credit: undefined }],
    ['an invalid credit url', { ...story, credit: { ...story.credit, url: 'nope' } }],
    [
      'a javascript: credit url',
      { ...story, credit: { ...story.credit, url: 'javascript:alert(1)' } },
    ],
    ['no recommended unit', { ...story, recommendedFrom: undefined }],
    ['an unknown field', { ...story, level: 'N5' }],
    [
      'a sentence with a review status (stories are authored)',
      {
        ...story,
        paragraphs: [[{ ...sentence, reviewStatus: 'reviewed' }]],
      },
    ],
  ],
);

describeSchema(
  'packStoryQuestionSchema',
  packStoryQuestionSchema,
  [['a question', question]],
  [
    ['two wrong options', { ...question, wrong: ['Fire', 'Tea'] }],
    ['four wrong options', { ...question, wrong: ['Fire', 'Tea', 'Rice', 'Milk'] }],
    ['a wrong option equal to the answer', { ...question, wrong: ['Water', 'Tea', 'Rice'] }],
    ['two equal wrong options', { ...question, wrong: ['Fire', 'Fire', 'Rice'] }],
    ['an empty prompt', { ...question, prompt: '' }],
  ],
);

describe('packStorySchema defaults', () => {
  it('defaults questions and sentence grammar to empty lists', () => {
    const parsed = packStorySchema.parse(story);
    expect(parsed.questions).toEqual([]);
    expect(parsed.paragraphs[0]![0]!.grammar).toEqual([]);
  });
});

describeSchema(
  'storyProgressRequestSchema',
  storyProgressRequestSchema,
  [
    ['zero', { position: 0 }],
    ['a position', { position: 7 }],
  ],
  [
    ['a negative position', { position: -1 }],
    ['a fraction', { position: 1.5 }],
    ['an unknown field', { position: 1, extra: true }],
  ],
);

describeSchema(
  'storyStateSchema',
  storyStateSchema,
  [
    [
      'a session of one choice exercise',
      {
        story: true,
        teachingCards: [],
        exercises: [
          { type: 'choice', payload: { prompt: 'p', options: [{ text: 'a' }], correct: 0 } },
        ],
      },
    ],
  ],
  [
    ['no exercises', { story: true, teachingCards: [], exercises: [] }],
    ['not a story state', { teachingCards: [], exercises: [] }],
  ],
);
