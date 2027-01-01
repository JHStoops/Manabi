import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigationType } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import type {
  CharacterPracticeSession,
  ComponentSession,
  ListeningSession,
  DrillSession,
  Item,
  LessonSession,
  SectionTestOutSession,
  TestOutSession,
  PracticeModeSession,
  StorySession,
  StudyListSession,
  TopicSession,
  UnitChallengeSession,
} from '@manabi/core';
import { TEST_EXERCISE_TYPE } from '@manabi/core/src/testExerciseType';
import type * as TestType from '@manabi/core/src/testExerciseType';
import type * as LangJa from '@manabi/lang-ja';
import '../../i18n';
import { ApiContext, SessionProvider } from '../../state/session';
import { AppThemeProvider } from '../../theme';
import { registerExerciseRenderer } from '../exercises/registry';
import '../exercises/renderers';
import LessonPlayerPage from './LessonPlayerPage';

// FR-046, FR-047, NFR-03, IF-03: the lesson player with the dummy test_echo exercise type.

// The real ja plugin shows items; answers are graded like the core test plugin: exact match is
// correct.
jest.mock('@manabi/lang-ja', () => {
  const actual = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const { testPlugin } = jest.requireActual<typeof TestType>('@manabi/core/src/testExerciseType');
  return { japanese: { ...actual.japanese, checkAnswer: testPlugin.checkAnswer } };
});

// FR-071: Hanzi Writer needs a real canvas; the stub names what it would animate.
jest.mock('../strokes/StrokeCanvas', () => ({
  StrokeCanvas: (props: { itemKey: string; character: string; mode: string }) => (
    <div data-testid="strokes">{`${props.mode} ${props.character} ${props.itemKey}`}</div>
  ),
}));

registerExerciseRenderer(TEST_EXERCISE_TYPE, () => import('../exercises/TestEchoRenderer'));

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

const item = (id: number, type: string, data: object) =>
  ({ id, key: `k${id}`, type, data, overrides: {} }) as unknown as Item;
const kana = item(1, 'kana', { character: 'あ', script: 'hiragana', romaji: 'a' });
const session: LessonSession = {
  id: 7,
  lessonId: 3,
  expiresAt: '2026-11-24T00:00:00.000Z',
  lessonTitle: 'Vowels',
  lessonType: 'kana',
  sectionLevel: 'kana',
  plugin: 'ja',
  teachingCards: [
    {
      item: kana,
      examples: [],
      words: [],
      strokeAnimation: false,
      facet: null,
      before: 0,
      refresher: false,
    },
  ],
  exercises: Array.from({ length: 10 }, (_, i) => ({
    type: TEST_EXERCISE_TYPE,
    payload: { prompt: `Type a${i}`, answer: `a${i}` },
  })),
};
const completion = { lessonId: 3, accuracy: 90, xpEarned: 12, totalXp: 12, level: 1, path: {} };

function show(
  post: jest.Mock = jest.fn((path: string) =>
    Promise.resolve(path === '/api/v1/lessons/{id}/sessions' ? session : completion),
  ),
  entry: string | { pathname: string; search?: string; state: unknown } = '/lesson/3',
) {
  const api = {
    POST: post,
    GET: jest.fn(() => Promise.resolve({ settings: {} })),
    PUT: jest.fn(() => Promise.resolve()),
  };
  render(
    <ApiContext.Provider value={api as unknown as ApiClient}>
      <AppThemeProvider>
        <SessionProvider>
          <MemoryRouter initialEntries={[entry]}>
            <Routes>
              <Route path="/lesson/:lessonId" element={<LessonPlayerPage mode="lesson" />} />
              <Route
                path="/unit/:unitId/test-out"
                element={<LessonPlayerPage mode="unitTestOut" />}
              />
              <Route
                path="/section/:sectionId/test-out"
                element={<LessonPlayerPage mode="sectionTestOut" />}
              />
              <Route
                path="/unit/:unitId/challenge"
                element={<LessonPlayerPage mode="challenge" />}
              />
              <Route path="/drill/:itemKey" element={<LessonPlayerPage mode="drill" />} />
              <Route path="/topic/:topicKey" element={<LessonPlayerPage mode="topic" />} />
              <Route path="/story/:storyKey" element={<LessonPlayerPage mode="story" />} />
              <Route path="/library/stories/:key" element={<Landed label="story" />} />
              <Route
                path="/practice/:courseId/:modeId"
                element={<LessonPlayerPage mode="practice" />}
              />
              <Route path="/study-list/:listId" element={<LessonPlayerPage mode="studyList" />} />
              <Route path="/listening/:courseId" element={<LessonPlayerPage mode="listening" />} />
              <Route
                path="/component/:courseId/:componentKey"
                element={<LessonPlayerPage mode="component" />}
              />
              <Route
                path="/characters/:courseId/:script"
                element={<LessonPlayerPage mode="characters" />}
              />
              <Route
                path="/authoring/lessons/:lessonId/preview"
                element={<LessonPlayerPage mode="preview" />}
              />
            </Routes>
          </MemoryRouter>
        </SessionProvider>
      </AppThemeProvider>
    </ApiContext.Provider>,
  );
  return api;
}

/** Where a leaving link lands, and how it got there (FR-253: replace, so Back skips the questions). */
function Landed({ label }: { label: string }) {
  return <p>{`${label} via ${useNavigationType()}`}</p>;
}

const button = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status').textContent;

/** Types into the exercise shown (the prompt names the answer) and presses Check. */
async function answer(text: string) {
  fireEvent.change(await screen.findByRole('textbox'), { target: { value: text } });
  fireEvent.click(button('Check'));
}

async function startExercises() {
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
  expect(screen.getByText('あ')).toBeTruthy(); // the teaching card
  fireEvent.click(button('Next'));
}

describe('LessonPlayerPage', () => {
  it('names the round, and goes on to the next one until the lesson is done (FR-257)', async () => {
    const roundDone = { ...completion, achievements: [], roundsDone: 2, rounds: 3 };
    let starts = 0;
    const post = jest.fn((path: string) => {
      if (path !== '/api/v1/lessons/{id}/sessions') {
        return Promise.resolve(starts === 1 ? roundDone : { ...roundDone, roundsDone: 3 });
      }
      starts += 1;
      return Promise.resolve({
        ...session,
        id: 6 + starts,
        teachingCards: [],
        exercises: session.exercises.slice(0, 1),
        round: 1 + starts,
        rounds: 3,
      });
    });
    show(post as unknown as jest.Mock);
    expect(await screen.findByText('Round 2 of 3')).toBeTruthy();
    expect(screen.getByText('1 exercise to practise what this lesson teaches.')).toBeTruthy();
    fireEvent.click(button('Start'));
    await answer('a0');
    fireEvent.click(button('Continue'));

    expect(await screen.findByRole('heading', { name: 'Round 2 of 3 done' })).toBeTruthy();
    expect(screen.getByText('1 more round to finish this lesson.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Done' })).toBeTruthy();
    fireEvent.click(button('Next round'));

    expect(await screen.findByText('Round 3 of 3')).toBeTruthy();
    fireEvent.click(button('Start'));
    await answer('a0');
    fireEvent.click(button('Continue'));
    expect(await screen.findByRole('heading', { name: 'Lesson' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next round' })).toBeNull();
  });

  it('introduces the lesson by title, type and items, then teaches a kana with romaji (FR-141)', async () => {
    const twoKana = {
      ...session,
      teachingCards: [
        {
          item: kana,
          examples: [],
          words: [],
          strokeAnimation: false,
          facet: null,
          before: 0,
          refresher: false,
        },
        {
          item: item(2, 'kana', { character: 'い', script: 'hiragana', romaji: 'i' }),
          examples: [],
          words: [],
          strokeAnimation: false,
          facet: null,
          before: 0,
        },
      ],
    };
    show(jest.fn(() => Promise.resolve(twoKana)));
    expect(await screen.findByRole('heading', { name: 'Vowels' })).toBeTruthy();
    expect(screen.getByText('Kana')).toBeTruthy();
    expect(screen.getByText('This lesson teaches 2 new items.')).toBeTruthy();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['あ', 'い']);

    fireEvent.click(button('Start'));
    expect(screen.getByText('あ').closest('[lang]')?.getAttribute('lang')).toBe('ja');
    expect(screen.getByText('Reading').nextSibling?.textContent).toBe('a');
    expect(screen.queryByText('Meaning')).toBeNull();
  });

  it('teaches a word with its reading and meaning, without romaji outside the kana section', async () => {
    const water = item(3, 'word', {
      written: '水',
      reading: 'みず',
      senses: [{ partsOfSpeech: ['n'], meanings: ['water'] }],
    });
    show(
      jest.fn(() =>
        Promise.resolve({
          ...session,
          lessonType: 'vocabulary',
          sectionLevel: 'N5',
          teachingCards: [
            {
              item: water,
              examples: [],
              words: [],
              strokeAnimation: false,
              facet: null,
              before: 0,
            },
          ],
        }),
      ),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(screen.getByText('水')).toBeTruthy();
    expect(screen.getByText('Reading').nextSibling?.textContent).toBe('みず');
    expect(screen.getByText('みず').getAttribute('lang')).toBe('ja');
    expect(screen.getByText('Meaning').nextSibling?.textContent).toBe('water');
  });

  it("animates a kanji's strokes and lists the words that use it (Product Spec section 5)", async () => {
    const rest = item(5, 'kanji', {
      character: '休',
      meanings: ['rest'],
      onReadings: ['キュウ'],
      kunReadings: ['やす.む'],
      strokeCount: 6,
      components: [],
    });
    const holiday = item(6, 'word', {
      written: '休み',
      reading: 'やすみ',
      senses: [{ partsOfSpeech: ['n'], meanings: ['holiday'] }],
    });
    show(
      jest.fn(() =>
        Promise.resolve({
          ...session,
          lessonType: 'kanji',
          sectionLevel: 'N5',
          teachingCards: [
            {
              item: rest,
              examples: [],
              words: [holiday],
              strokeAnimation: true,
              facet: null,
              before: 0,
            },
            {
              item: { ...rest, id: 7 },
              examples: [],
              words: [],
              strokeAnimation: false,
              facet: null,
              before: 0,
            },
          ],
        }),
      ),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect((await screen.findByTestId('strokes')).textContent).toBe('animate 休 k5');
    const words = screen.getByRole('region', { name: 'Words with 休' });
    expect(words.textContent).toContain('休み');
    expect(words.textContent).toContain('やすみ');
    expect(words.textContent).toContain('holiday');

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('heading', { name: 'New item 2 of 2' })).toBeTruthy();
    expect(screen.queryByTestId('strokes')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Words with 休' })).toBeNull();
  });

  it("shows a kanji's reading card mid-lesson, keeping progress and the retry round (Product Spec 5, #237)", async () => {
    const rest = item(5, 'kanji', {
      character: '休',
      meanings: ['rest'],
      onReadings: ['キュウ'],
      kunReadings: ['やす.む'],
      strokeCount: 6,
      components: [],
    });
    const holiday = item(6, 'word', {
      written: '休み',
      reading: 'やすみ',
      senses: [{ partsOfSpeech: ['n'], meanings: ['holiday'] }],
    });
    const card = { item: rest, examples: [] };
    const api = show(
      jest.fn((path: string) =>
        Promise.resolve(
          path === '/api/v1/lessons/{id}/sessions'
            ? {
                ...session,
                lessonType: 'kanji',
                sectionLevel: 'N5',
                teachingCards: [
                  { ...card, words: [], strokeAnimation: true, facet: 'meaning', before: 0 },
                  {
                    ...card,
                    words: [holiday],
                    strokeAnimation: false,
                    facet: 'reading',
                    before: 2,
                  },
                ],
              }
            : completion,
        ),
      ),
    );
    // The intro names the kanji once, though it has two cards.
    expect(await screen.findByText('This lesson teaches 1 new items.')).toBeTruthy();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['休']);
    fireEvent.click(button('Start'));
    // The meaning card: kanji, meaning and strokes; no reading or words yet.
    expect(screen.getByRole('heading', { name: 'New item 1 of 1' })).toBeTruthy();
    expect(screen.getByText('Meaning').nextSibling?.textContent).toBe('rest');
    expect(screen.queryByText('Reading')).toBeNull();
    expect((await screen.findByTestId('strokes')).textContent).toBe('animate 休 k5');
    expect(screen.queryByRole('region', { name: 'Words with 休' })).toBeNull();
    fireEvent.click(button('Next'));

    const progress = () => Number(screen.getByLabelText('Lesson progress').getAttribute('value'));
    await answer('a0');
    fireEvent.click(button('Continue'));
    await answer('x'); // exercise 1, wrong twice: it comes back at the end
    await answer('y');
    fireEvent.click(button('Continue'));
    expect(progress()).toBe(1);

    // The reading card, after the meaning exercises and before the rest.
    const heading = screen.getByRole('heading', { name: 'How to read 休' });
    expect(heading.querySelector('[lang="ja"]')?.textContent).toBe('休');
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Words with 休' }).closest('[tabindex]'),
    );
    expect(screen.getByText('Reading').nextSibling?.textContent).toBe('やす.む');
    expect(screen.queryByText('Meaning')).toBeNull();
    expect(screen.queryByTestId('strokes')).toBeNull();
    expect(screen.getByRole('region', { name: 'Words with 休' }).textContent).toContain('やすみ');
    expect(progress()).toBe(1);
    fireEvent.click(button('Next'));

    for (let i = 2; i < 10; i++) {
      expect(screen.getByLabelText(`Type a${i}`)).toBeTruthy();
      await answer(`a${i}`);
      fireEvent.click(button('Continue'));
    }
    // The retry round: the miss again, with no card in between.
    expect(screen.getByLabelText('Type a1')).toBeTruthy();
    await answer('a1');
    fireEvent.click(button('Continue'));
    expect(await screen.findByText('Accuracy 90%')).toBeTruthy();
    expect(api.POST).toHaveBeenLastCalledWith(
      '/api/v1/lesson-sessions/{id}/complete',
      expect.objectContaining({
        body: {
          responses: [
            { attempts: ['a0'] },
            { attempts: ['x', 'y'] },
            ...Array.from({ length: 8 }, (_, i) => ({ attempts: [`a${i + 2}`] })),
          ],
        },
      }),
    );
  });

  it('shows a refresher card for an earlier item mid-lesson, labelled as a refresher (FR-041, #256)', async () => {
    const i = item(2, 'kana', { character: 'い', script: 'hiragana', romaji: 'i' });
    const newCard = session.teachingCards[0]!;
    show(
      jest.fn(() =>
        Promise.resolve({
          ...session,
          teachingCards: [newCard, { ...newCard, item: i, before: 2, refresher: true }],
        }),
      ),
    );
    // The intro lists only the new item as taught, and counts the refresher apart.
    expect(await screen.findByText('This lesson teaches 1 new items.')).toBeTruthy();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['あ']);
    expect(screen.getByText('It also brings back 1 item from an earlier lesson.')).toBeTruthy();
    fireEvent.click(button('Start'));
    expect(screen.getByRole('heading', { name: 'New item 1 of 1' })).toBeTruthy();
    fireEvent.click(button('Next'));

    await answer('a0');
    fireEvent.click(button('Continue'));
    await answer('a1');
    fireEvent.click(button('Continue'));
    // Before the third exercise: the refresher, with its term in its own language.
    const heading = screen.getByRole('heading', { name: 'Refresher: い' });
    expect(heading.querySelector('[lang="ja"]')?.textContent).toBe('い');
    expect(screen.getByText('Reading').nextSibling?.textContent).toBe('i');
    expect(screen.queryByRole('heading', { name: /New item/ })).toBeNull();
    fireEvent.click(button('Next'));
    expect(screen.getByLabelText('Type a2')).toBeTruthy();
  });

  it('shows the example sentence and its translation on a card that has one, and none otherwise (FR-041)', async () => {
    const water = item(3, 'word', {
      written: '水',
      reading: 'みず',
      senses: [{ partsOfSpeech: ['n'], meanings: ['water'] }],
    });
    const example = {
      text: '水をください。',
      translation: 'Water, please.',
      credit: {
        source: 'tatoeba' as const,
        attribution: {
          sentence: {
            sourceId: '1',
            owner: 'yuki',
            url: 'https://tatoeba.org/sentences/show/1',
            licence: 'CC BY 2.0 FR',
            datasetVersion: '2026-11-09',
          },
          translation: {
            sourceId: '2',
            owner: null,
            url: 'https://tatoeba.org/sentences/show/2',
            licence: 'CC BY 2.0 FR',
            datasetVersion: '2026-11-09',
          },
        },
        edited: false,
        translationEdited: false,
      },
      tiles: [
        { surface: '水', base: '水', reading: 'みず' },
        { surface: 'を', base: 'を', reading: 'を' },
        { surface: 'ください', base: 'くださる', reading: 'ください' },
      ],
    };
    show(
      jest.fn(() =>
        Promise.resolve({
          ...session,
          lessonType: 'vocabulary',
          sectionLevel: 'N5',
          teachingCards: [
            {
              item: water,
              examples: [example],
              words: [],
              strokeAnimation: false,
              facet: null,
              before: 0,
            },
            {
              item: { ...water, id: 4 },
              examples: [],
              words: [],
              strokeAnimation: false,
              facet: null,
              before: 0,
            },
          ],
        }),
      ),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(screen.getByText('Example')).toBeTruthy();
    // FR-093: each tile a tappable word, with the stored text's punctuation kept.
    const sentence = screen.getByText('ください').closest('[lang="ja"]')!;
    expect(sentence.textContent).toBe('水みずをください。');
    expect(screen.getByText('Water, please.')).toBeTruthy();
    // FR-239: the example's credit sits behind an info button.
    fireEvent.click(screen.getByRole('button', { name: 'Sentence credits' }));
    expect(screen.getByRole('link', { name: 'Tatoeba #1 by yuki' })).toBeTruthy();
    fireEvent.click(button('Next'));
    expect(screen.queryByText('Example')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sentence credits' })).toBeNull();
  });

  it('teaches a grammar point with its pattern, meaning, formation table and two examples (Product Spec 6)', async () => {
    const point = item(4, 'grammar', {
      pattern: 'Verb-te + ください',
      meaning: 'please do',
      formation: [{ wordType: 'Verb', form: 'te-form + ください', example: '見てください' }],
    });
    const example = (text: string) => ({ text, translation: `${text} (en)`, tiles: [] });
    show(
      jest.fn(() =>
        Promise.resolve({
          ...session,
          lessonType: 'grammar',
          sectionLevel: 'N5',
          teachingCards: [
            {
              item: point,
              examples: [example('見てください。'), example('来てください。')],
              words: [],
              strokeAnimation: false,
              facet: null,
              before: 0,
            },
          ],
        }),
      ),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(screen.getByText('Verb-te + ください')).toBeTruthy();
    expect(screen.getByText('Meaning').nextSibling?.textContent).toBe('please do');
    const table = screen.getByRole('table', { name: 'Formation' });
    expect(table.textContent).toBe(
      'FormationWord typeFormExampleVerbte-form + ください見てください',
    );
    expect(screen.getAllByText('Example')).toHaveLength(3);
    expect(screen.getByText('来てください。 (en)')).toBeTruthy();
  });

  it('plays a preview without recording a completion (FR-224)', async () => {
    const preview: Partial<LessonSession> = { ...session };
    delete preview.id;
    delete preview.expiresAt;
    const post = jest.fn(() => Promise.resolve(preview));
    show(post, '/authoring/lessons/3/preview');
    await startExercises();
    await answer('wrong');
    await answer('still wrong');
    fireEvent.click(button('Continue'));
    for (let i = 1; i < 10; i++) {
      await answer(`a${i}`);
      fireEvent.click(button('Continue'));
    }
    await answer('a0'); // the retry round
    fireEvent.click(button('Continue'));

    expect(await screen.findByText('Accuracy 90%')).toBeTruthy();
    expect(screen.getByText('Preview: nothing is recorded.')).toBeTruthy();
    expect(post.mock.calls).toEqual([
      ['/api/v1/authoring/lessons/{id}/preview', { params: { path: { id: '3' } }, body: {} }],
    ]);
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe(
      '/authoring/lessons/3',
    );
  });

  it('refuses a course whose language plugin this app does not ship', async () => {
    show(jest.fn(() => Promise.resolve({ ...session, plugin: 'xx' })));
    expect((await screen.findByRole('alert')).textContent).toMatch(/cannot play this course/);
  });

  it('names the taught answer when an also-accepted answer is right, only then (FR-229, #304)', async () => {
    // The mocked plugin checks only the first entry, so the also entry leads the list here.
    const typed = (accept: object[]) => ({
      type: 'typed_answer',
      payload: { prompt: 'Sei', answerLanguage: 'base', accept },
    });
    const life = { text: 'life', tiles: [] };
    const raw = { text: 'raw', tiles: [], source: 'also' };
    show(
      jest.fn(() =>
        Promise.resolve({ ...session, exercises: [typed([raw, life]), typed([life, raw])] }),
      ),
    );
    await startExercises();
    await answer('raw');
    expect(status()).toBe('Correct. The taught answer is: life');
    fireEvent.click(button('Continue'));
    await answer('life');
    expect(status()).toBe('Correct!');
  });

  it('counts wrong-then-right as correct and re-queues an exercise wrong twice', async () => {
    const api = show();
    await startExercises();

    await answer('nope');
    expect(status()).toBe('!Not quite, try once more.');
    expect(status()).not.toContain('a0'); // the answer is not revealed
    // The second try needs a new answer: Enter again cannot spend it on the same one.
    expect(button('Check').getAttribute('aria-disabled')).toBe('true');
    await answer('a0');
    expect(status()).toBe('Correct!');
    fireEvent.click(button('Continue'));

    await answer('x');
    await answer('y');
    expect(status()).toBe('Not quite. The answer is: a1');
    fireEvent.click(button('Continue'));

    for (let i = 2; i < 10; i++) {
      expect(screen.getByLabelText(`Type a${i}`)).toBeTruthy();
      await answer(`a${i}`);
      fireEvent.click(button('Continue'));
    }
    // FR-047: the miss comes back at the end.
    expect(screen.getByLabelText('Type a1')).toBeTruthy();
    expect(screen.getByRole('textbox')).toHaveProperty('value', '');
    await answer('a1');
    fireEvent.click(button('Continue'));

    expect(await screen.findByText('Accuracy 90%')).toBeTruthy();
    expect(screen.getByText('+12 XP')).toBeTruthy();
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/lesson-sessions/{id}/complete', {
      params: { path: { id: '7' } },
      body: {
        responses: [
          { attempts: ['nope', 'a0'] },
          { attempts: ['x', 'y'] },
          ...Array.from({ length: 8 }, (_, i) => ({ attempts: [`a${i + 2}`] })),
        ],
      },
      idempotencyKey: 'lesson-session-7',
    });
  });

  it('shows feedback without any network call', async () => {
    const api = show();
    await startExercises();
    expect(api.POST).toHaveBeenCalledTimes(1); // starting the session
    await answer('a0');
    expect(status()).toBe('Correct!');
    expect(api.POST).toHaveBeenCalledTimes(1);
  });

  it('completes a lesson by keyboard alone', async () => {
    show();
    const enter = () => fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    await screen.findByRole('button', { name: 'Start' });
    enter(); // start: focus is on the screen content
    expect(screen.getByText('New item 1 of 1')).toBeTruthy();
    enter();
    for (let i = 0; i < 10; i++) {
      const input = await screen.findByLabelText(`Type a${i}`);
      input.focus();
      fireEvent.change(input, { target: { value: `a${i}` } });
      enter(); // Enter in the field checks
      expect(document.activeElement).toBe(button('Continue'));
      enter(); // Enter on the focused Continue button
    }
    expect(await screen.findByText('Accuracy 90%')).toBeTruthy();
    expect(screen.getByTestId('confetti')).toBeTruthy(); // FR-167: motion is on by default
  });

  it('does not check an answer on the Enter that confirms IME text (FR-142, #371)', async () => {
    show();
    await startExercises();
    const input = await screen.findByLabelText('Type a0');
    input.focus();
    fireEvent.change(input, { target: { value: 'a' } });
    // WebKit fires compositionend first, so the confirming Enter has only keyCode 229.
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(status()).toBe('');
    expect(button('Check')).toBeTruthy();
    fireEvent.change(input, { target: { value: 'a0' } });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 13 });
    expect(status()).toBe('Correct!');
  });

  it('keeps the Check button unusable until there is an answer', async () => {
    show();
    await startExercises();
    await screen.findByRole('textbox');
    expect(button('Check').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button('Check'));
    expect(status()).toBe('');
  });

  it('treats an empty answer as none', async () => {
    show();
    await startExercises();
    const input = await screen.findByRole('textbox');
    fireEvent.change(input, { target: { value: 'a' } });
    fireEvent.change(input, { target: { value: '' } });
    expect(button('Check').getAttribute('aria-disabled')).toBe('true');
  });

  it('shows an error when an answer cannot be graded', async () => {
    const broken = {
      ...session,
      teachingCards: [],
      exercises: [{ type: TEST_EXERCISE_TYPE, payload: { prompt: 'Broken' } }],
    };
    show(jest.fn(() => Promise.resolve(broken)));
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await answer('a');
    expect(screen.getByRole('alert').textContent).toMatch(/could not be checked/);
    expect(screen.getByRole('textbox')).toBeTruthy(); // the exercise stays
  });

  it('shows a load failure', async () => {
    show(jest.fn(() => Promise.reject(new TypeError('offline'))));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Cannot reach the server/);
    expect(screen.getByRole('link', { name: 'Leave lesson' })).toBeTruthy();
  });

  describe('audio (FR-135)', () => {
    const listening = { type: 'listen_choose', payload: {} };
    const withListening = { ...session, exercises: [listening, ...session.exercises] };
    const speakers = () => screen.queryAllByRole('button', { name: /^Play / });
    const realFetch = globalThis.fetch;

    afterEach(() => {
      Object.assign(globalThis, { speechSynthesis: undefined, fetch: realFetch });
      localStorage.clear();
    });

    it("shows a kana card's clip speakers and skips listening exercises when the device has no voice", async () => {
      const clips: string[] = [];
      Object.assign(globalThis, {
        Audio: function (this: { play(): Promise<void>; pause(): void }, src: string) {
          clips.push(src);
          this.play = () => Promise.resolve();
          this.pause = () => {};
        },
      });
      show(jest.fn(() => Promise.resolve(withListening)));
      fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
      // #315: the kana's server clip plays with no device voice (normal and slow).
      expect(speakers()).toHaveLength(2);
      fireEvent.click(speakers()[0]!);
      await waitFor(() => expect(clips).toEqual([`/api/v1/media/audio/item/${kana.id}`]));
      fireEvent.click(button('Next'));
      expect(await screen.findByLabelText('Type a0')).toBeTruthy(); // not the listening exercise
    });

    it('plays a listening exercise on a device without a voice when its server clip loads (#68)', async () => {
      const fetch = jest.fn((url: string) => Promise.resolve({ ok: url.endsWith('/item/3') }));
      Object.assign(globalThis, { fetch });
      const heard = (itemId: number) => ({
        type: 'dictation',
        payload: {
          prompt: `Type what you hear ${itemId}`,
          audio: { text: '水', reading: 'みず', itemId },
          accept: [{ text: 'みず', tiles: [{ surface: 'みず', base: '水', reading: 'みず' }] }],
        },
      });
      show(
        jest.fn(() =>
          Promise.resolve({ ...session, teachingCards: [], exercises: [heard(4), heard(3)] }),
        ),
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
      // Item 4's clip fails, so it is skipped; item 3's loads, so it plays.
      expect(await screen.findByRole('textbox', { name: 'Type what you hear 3' })).toBeTruthy();
      expect(fetch).toHaveBeenCalledWith('/api/v1/media/audio/item/4');
      expect(speakers()).toHaveLength(2);
    });

    it("skips listening exercises for 15 minutes on can't listen now, without an accuracy penalty (FR-134)", async () => {
      jest.useFakeTimers();
      Object.assign(globalThis, {
        speechSynthesis: {
          getVoices: () => [{ lang: 'ja-JP', name: 'Kyoko' }],
          addEventListener() {},
          removeEventListener() {},
          speak() {},
          cancel() {},
        },
      });
      const dictation = {
        type: 'dictation',
        payload: {
          prompt: 'Type what you hear',
          audio: { text: '水', reading: 'みず' },
          accept: [{ text: 'みず', tiles: [{ surface: 'みず', base: '水', reading: 'みず' }] }],
        },
      };
      const preview: Partial<LessonSession> = {
        ...session,
        teachingCards: [],
        exercises: [dictation, ...session.exercises.slice(1, 9), dictation],
      };
      delete preview.id;
      delete preview.expiresAt;
      const post = jest.fn(() => Promise.resolve(preview));
      show(post, '/authoring/lessons/3/preview');
      fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
      expect(await screen.findByRole('textbox', { name: 'Type what you hear' })).toBeTruthy();
      fireEvent.click(button("Can't listen now"));
      for (let i = 1; i < 9; i++) {
        await answer(`a${i}`);
        fireEvent.click(button('Continue'));
      }
      // The last listening exercise is skipped too; skips count neither right nor wrong.
      expect(await screen.findByText('Accuracy 100%')).toBeTruthy();
      cleanup();

      // Within the 15 minutes the next lesson skips listening as well; after them it plays it.
      show(post, '/authoring/lessons/3/preview');
      fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
      expect(await screen.findByLabelText('Type a1')).toBeTruthy();
      cleanup();
      act(() => jest.advanceTimersByTime(15 * 60_000));
      show(post, '/authoring/lessons/3/preview');
      fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
      expect(await screen.findByLabelText('Type what you hear')).toBeTruthy();
      jest.useRealTimers();
    });

    it("plays the answer's server clip after feedback with no device voice (#276, FR-130)", async () => {
      const clips: string[] = [];
      Object.assign(globalThis, {
        Audio: function (this: { play(): Promise<void>; pause(): void }, src: string) {
          clips.push(src);
          this.play = () => Promise.resolve();
          this.pause = () => {};
        },
      });
      const typed = (answerClip?: object) => ({
        type: 'typed_answer',
        payload: {
          prompt: 'Water',
          answerLanguage: 'target',
          accept: [{ text: 'みず', tiles: [{ surface: 'みず', base: '水', reading: 'みず' }] }],
        },
        answerClip,
      });
      show(
        jest.fn(() =>
          Promise.resolve({
            ...session,
            teachingCards: [],
            exercises: [typed({ type: 'item', id: 3 }), typed()],
          }),
        ),
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
      fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'みず' } });
      fireEvent.click(button('Check'));
      fireEvent.click(screen.getByRole('button', { name: 'Play answer' }));
      await waitFor(() => expect(clips).toEqual(['/api/v1/media/audio/item/3']));
      // An answer no clip says has no speaker without a device voice.
      fireEvent.click(button('Continue'));
      fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'みず' } });
      fireEvent.click(button('Check'));
      expect(screen.queryByRole('button', { name: 'Play answer' })).toBeNull();
    });

    it('speaks the reading from the teaching card and the answer after feedback', async () => {
      const speak = jest.fn();
      Object.assign(globalThis, {
        speechSynthesis: {
          getVoices: () => [{ lang: 'ja-JP', name: 'Kyoko' }],
          addEventListener() {},
          removeEventListener() {},
          speak,
          cancel() {},
        },
        SpeechSynthesisUtterance: function (this: { text: string }, text: string) {
          this.text = text;
        },
      });
      const water = item(3, 'word', {
        written: '水',
        reading: 'みず',
        senses: [{ partsOfSpeech: ['n'], meanings: ['water'] }],
      });
      const typed = {
        type: 'typed_answer',
        payload: {
          prompt: 'Water',
          answerLanguage: 'target',
          accept: [{ text: 'みず', tiles: [{ surface: 'みず', base: '水', reading: 'みず' }] }],
        },
      };
      show(
        jest.fn(() =>
          Promise.resolve({
            ...session,
            lessonType: 'vocabulary',
            sectionLevel: 'N5',
            teachingCards: [
              {
                item: water,
                examples: [],
                words: [],
                strokeAnimation: false,
                facet: null,
                before: 0,
              },
            ],
            exercises: [typed],
          }),
        ),
      );
      // FR-130: the word's server clip is tried first; here it cannot play (NFR-23).
      const clips: string[] = [];
      Object.assign(globalThis, {
        Audio: function (this: { play(): Promise<void>; pause(): void }, src: string) {
          clips.push(src);
          this.play = () => Promise.reject(new Error('503'));
          this.pause = () => {};
        },
      });
      fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
      expect(speakers()).toHaveLength(2); // normal and slow
      fireEvent.click(speakers()[0]!);
      await waitFor(() => expect(speak).toHaveBeenCalledTimes(1));
      expect(speak.mock.calls[0]![0]).toMatchObject({ text: 'みず', rate: 1 });
      expect(clips).toEqual([`/api/v1/media/audio/item/${water.id}`]);
      fireEvent.click(screen.getByRole('button', { name: 'Play word slowly' }));
      await waitFor(() => expect(speak).toHaveBeenCalledTimes(2));
      expect(speak.mock.calls[1]![0]).toMatchObject({ rate: 0.5 });

      fireEvent.click(button('Next'));
      fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'みず' } });
      fireEvent.click(button('Check'));
      fireEvent.click(screen.getByRole('button', { name: 'Play answer' }));
      expect(speak).toHaveBeenCalledTimes(3);
      expect(speak.mock.calls[2]![0]).toMatchObject({ text: 'みず' });
    });
  });
});

// FR-024: the unit test-out, played by the same player.
describe('LessonPlayerPage test-out', () => {
  const testOut: TestOutSession = {
    id: 9,
    unitId: 5,
    unitTitle: 'Greetings',
    expiresAt: '2026-11-24T00:00:00.000Z',
    sectionLevel: 'N5',
    plugin: 'ja',
    exercises: Array.from({ length: 20 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type t${i}`, answer: `t${i}` },
    })),
  };

  async function play(passed: boolean) {
    const result = { unitId: 5, passed, accuracy: passed ? 100 : 80, totalXp: 30, level: 1 };
    const api = show(
      jest.fn((path: string) =>
        Promise.resolve(
          path === '/api/v1/units/{id}/test-out'
            ? testOut
            : { ...result, xpEarned: passed ? 30 : 0, path: {} },
        ),
      ),
      '/unit/5/test-out',
    );
    expect(await screen.findByRole('heading', { name: 'Test out of Greetings' })).toBeTruthy();
    expect(screen.getByText(/Answer 20 exercises\. Get 85% right/)).toBeTruthy();
    fireEvent.click(button('Start'));
    for (let i = 0; i < 20; i++) {
      await answer(`t${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('link', { name: 'Done' });
    return api;
  }

  it('starts from the unit, completes with its own key, and shows a pass', async () => {
    const api = await play(true);
    expect(api.POST).toHaveBeenCalledWith('/api/v1/units/{id}/test-out', {
      params: { path: { id: '5' } },
      body: {},
    });
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/test-out-sessions/{id}/complete', {
      params: { path: { id: '9' } },
      body: { responses: testOut.exercises.map((_, i) => ({ attempts: [`t${i}`] })) },
      idempotencyKey: 'test-out-session-9',
    });
    expect(screen.getByRole('heading', { name: 'Unit complete!' })).toBeTruthy();
    expect(screen.getByText('Accuracy 100%')).toBeTruthy();
    expect(screen.getByText('+30 XP')).toBeTruthy();
  });

  it('shows a fail with the pass mark', async () => {
    await play(false);
    expect(screen.getByRole('heading', { name: /you need 85% to pass/ })).toBeTruthy();
    expect(screen.getByText('Accuracy 80%')).toBeTruthy();
  });

  it('saves each answer once, as it becomes final (FR-260)', async () => {
    const api = await play(true);
    expect(api.PUT.mock.calls).toEqual(
      testOut.exercises.map((_, index) => [
        '/api/v1/test-out-sessions/{id}/answers/{index}',
        { params: { path: { id: '9', index } }, body: { attempts: [`t${index}`] } },
      ]),
    );
  });

  it('goes on after the answers the server kept, and completes with them (FR-260)', async () => {
    const answers = Object.fromEntries(
      Array.from({ length: 18 }, (_, i) => [i, { attempts: [i === 3 ? 'no' : `t${i}`] }]),
    );
    const api = show(
      jest.fn((path: string) =>
        Promise.resolve(
          path === '/api/v1/units/{id}/test-out'
            ? { ...testOut, answers }
            : {
                unitId: 5,
                passed: true,
                accuracy: 95,
                totalXp: 30,
                level: 1,
                xpEarned: 30,
                path: {},
              },
        ),
      ),
      '/unit/5/test-out',
    );
    expect(
      await screen.findByText('You have answered 18 of 20. Your answers are saved.'),
    ).toBeTruthy();
    fireEvent.click(button('Continue'));
    // FR-047: the kept wrong answer comes back at the end.
    for (const i of [18, 19, 3]) {
      await answer(`t${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('link', { name: 'Done' });
    expect(api.PUT).toHaveBeenCalledTimes(2);
    expect(api.POST).toHaveBeenLastCalledWith(
      '/api/v1/test-out-sessions/{id}/complete',
      expect.objectContaining({
        body: {
          responses: [...Object.values(answers), { attempts: ['t18'] }, { attempts: ['t19'] }],
        },
      }),
    );
  });
});

// FR-259: the section test-out, played and completed like a unit's.
describe('LessonPlayerPage section test-out', () => {
  const testOut: SectionTestOutSession = {
    id: 12,
    sectionId: 6,
    sectionTitle: 'N5 part 1',
    unitIds: [1, 2, 3],
    expiresAt: '2026-12-24T00:00:00.000Z',
    sectionLevel: 'N5',
    plugin: 'ja',
    exercises: Array.from({ length: 40 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type s${i}`, answer: `s${i}` },
    })),
  };

  it.each([
    [true, 'Section complete!'],
    [false, /you need 85% to pass/],
  ])('says what it covers, and completes with passed %s', async (passed, heading) => {
    const result = { sectionId: 6, passed, accuracy: 90, xpEarned: 60, totalXp: 60, level: 1 };
    const api = show(
      jest.fn((path: string) =>
        Promise.resolve(
          path === '/api/v1/sections/{id}/test-out' ? testOut : { ...result, path: {} },
        ),
      ),
      '/section/6/test-out',
    );
    expect(await screen.findByRole('heading', { name: 'Test out of N5 part 1' })).toBeTruthy();
    expect(screen.getByText(/Answer 40 exercises on 3 units\. Get 85% right/)).toBeTruthy();
    expect(api.POST).toHaveBeenCalledWith('/api/v1/sections/{id}/test-out', {
      params: { path: { id: '6' } },
      body: {},
    });
    fireEvent.click(button('Start'));
    for (let i = 0; i < 40; i++) {
      await answer(`s${i}`);
      fireEvent.click(button('Continue'));
    }
    expect(await screen.findByRole('heading', { name: heading })).toBeTruthy();
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/test-out-sessions/{id}/complete', {
      params: { path: { id: '12' } },
      body: { responses: testOut.exercises.map((_, i) => ({ attempts: [`s${i}`] })) },
      idempotencyKey: 'test-out-session-12',
    });
  });
});

// FR-057, FR-058: the unit challenge, played by the same player and completed like a lesson.
describe('LessonPlayerPage challenge', () => {
  const challenge: UnitChallengeSession = {
    id: 11,
    challenge: true,
    unitId: 5,
    unitTitle: 'Greetings',
    expiresAt: '2026-11-24T00:00:00.000Z',
    sectionLevel: 'N5',
    plugin: 'ja',
    exercises: Array.from({ length: 10 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type c${i}`, answer: `c${i}` },
    })),
  };

  it('starts from the unit, completes as a lesson session, and shows its XP', async () => {
    const result = { unitId: 5, accuracy: 100, xpEarned: 23, totalXp: 23, level: 1, path: {} };
    const api = show(
      jest.fn((path: string) =>
        Promise.resolve(path === '/api/v1/units/{id}/challenge' ? challenge : result),
      ),
      '/unit/5/challenge',
    );
    expect(await screen.findByRole('heading', { name: 'Challenge: Greetings' })).toBeTruthy();
    expect(screen.getByText(/10 exercises with grammar from the next level/)).toBeTruthy();
    fireEvent.click(button('Start'));
    for (let i = 0; i < 10; i++) {
      await answer(`c${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('link', { name: 'Done' });
    expect(api.POST).toHaveBeenCalledWith('/api/v1/units/{id}/challenge', {
      params: { path: { id: '5' } },
      body: {},
    });
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/lesson-sessions/{id}/complete', {
      params: { path: { id: '11' } },
      body: { responses: challenge.exercises.map((_, i) => ({ attempts: [`c${i}`] })) },
      idempotencyKey: 'lesson-session-11',
    });
    expect(screen.getByRole('heading', { name: 'Challenge complete!' })).toBeTruthy();
    expect(screen.getByText('+23 XP')).toBeTruthy();
  });
});

// FR-094: a drill on one item, played by the same player and completed like a lesson.
describe('LessonPlayerPage resumed (FR-262)', () => {
  const answers = { 0: { attempts: ['a0'] }, 1: { attempts: ['no', 'a1'] }, 2: { skipped: true } };
  const play = (kept: object) =>
    show(
      jest.fn((path: string) =>
        Promise.resolve(
          path === '/api/v1/lessons/{id}/sessions' ? { ...session, answers: kept } : completion,
        ),
      ),
    );

  it('goes on after the kept answers, without the cards before them', async () => {
    const api = play(answers);
    expect(await screen.findByRole('heading', { name: 'Vowels' })).toBeTruthy();
    expect(screen.getByText('You have answered 3 of 10. Your answers are saved.')).toBeTruthy();
    fireEvent.click(button('Continue'));
    for (let i = 3; i < 10; i++) {
      await answer(`a${i}`);
      fireEvent.click(button('Continue'));
    }
    await waitFor(() => expect(api.POST).toHaveBeenCalledTimes(2));
    expect(api.PUT.mock.calls).toEqual(
      [3, 4, 5, 6, 7, 8, 9].map((index) => [
        '/api/v1/lesson-sessions/{id}/answers/{index}',
        { params: { path: { id: '7', index } }, body: { attempts: [`a${index}`] } },
      ]),
    );
    expect(api.POST).toHaveBeenLastCalledWith(
      '/api/v1/lesson-sessions/{id}/complete',
      expect.objectContaining({
        body: {
          responses: [
            ...Object.values(answers),
            ...[3, 4, 5, 6, 7, 8, 9].map((i) => ({ attempts: [`a${i}`] })),
          ],
        },
      }),
    );
  });

  it('completes when only the last step was lost', async () => {
    const all = Object.fromEntries(session.exercises.map((_, i) => [i, { attempts: [`a${i}`] }]));
    const api = play(all);
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(api.POST).toHaveBeenCalledTimes(2));
    expect(api.PUT).not.toHaveBeenCalled();
  });
});

describe('LessonPlayerPage drill', () => {
  const drill: DrillSession = {
    id: 12,
    drill: true,
    item: kana,
    expiresAt: '2026-11-24T00:00:00.000Z',
    sectionLevel: 'kana',
    plugin: 'ja',
    beyond: null,
    teachingCards: [],
    exercises: Array.from({ length: 10 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type d${i}`, answer: `d${i}` },
    })),
  };
  const result = { itemKey: 'k1', accuracy: 100, xpEarned: 5, totalXp: 5, level: 1 };
  const start = (session: DrillSession) =>
    show(
      jest.fn((path: string) =>
        Promise.resolve(path === '/api/v1/items/{key}/drill' ? session : result),
      ),
      { pathname: '/drill/k1', state: { from: '/library/kana/k1' } },
    );

  it('names the item, completes as a lesson session, shows its XP and goes back', async () => {
    const api = start(drill);
    expect(await screen.findByRole('heading', { name: 'Practice あ' })).toBeTruthy();
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(button('Start'));
    for (let i = 0; i < 10; i++) {
      await answer(`d${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('heading', { name: 'Practice complete!' });
    expect(api.POST).toHaveBeenCalledWith('/api/v1/items/{key}/drill', {
      params: { path: { key: 'k1' } },
      body: {},
    });
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/lesson-sessions/{id}/complete', {
      params: { path: { id: '12' } },
      body: { responses: drill.exercises.map((_, i) => ({ attempts: [`d${i}`] })) },
      idempotencyKey: 'lesson-session-12',
    });
    expect(screen.getByText('+5 XP')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe(
      '/library/kana/k1',
    );
  });

  it('says when the item is beyond the path, then teaches it first (owner decision on #76)', async () => {
    start({
      ...drill,
      beyond: { levelCode: 'N4', unitTitle: 'Travel' },
      teachingCards: [
        {
          item: kana,
          examples: [],
          words: [],
          strokeAnimation: false,
          facet: null,
          before: 0,
          refresher: false,
        },
      ],
    });
    expect((await screen.findByRole('note')).textContent).toBe(
      "This is beyond where you are on your path (taught in N4, Travel). Go ahead if you're curious!",
    );
    await startExercises();
    expect(await screen.findByText('Type d0')).toBeTruthy();
  });
});

// FR-245: a topic session, played by the same player and completed like a drill.
describe('LessonPlayerPage topic', () => {
  const card = {
    item: kana,
    examples: [],
    words: [],
    strokeAnimation: false,
    facet: null,
    before: 0,
    refresher: false,
  };
  const topic: TopicSession = {
    id: 21,
    topic: true,
    topicKey: 'food',
    topicTitle: 'Food',
    expiresAt: '2026-11-24T00:00:00.000Z',
    sectionLevel: 'kana',
    plugin: 'ja',
    beyond: null,
    teachingCards: [],
    exercises: Array.from({ length: 10 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type t${i}`, answer: `t${i}` },
    })),
  };
  const result = { topicKey: 'food', accuracy: 100, xpEarned: 5, totalXp: 5, level: 1 };
  const start = (session: TopicSession, from?: string) =>
    show(
      jest.fn((path: string) =>
        Promise.resolve(path === '/api/v1/topics/{key}/session' ? session : result),
      ),
      from ? { pathname: '/topic/food', state: { from } } : '/topic/food',
    );

  it('names the topic, completes as a lesson session, shows its XP and goes back', async () => {
    const api = start(topic, '/library/topics/food');
    expect(await screen.findByRole('heading', { name: 'Practise: Food' })).toBeTruthy();
    screen.getByText('10 exercises on this topic. Earn XP.');
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(button('Start'));
    for (let i = 0; i < 10; i++) {
      await answer(`t${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('heading', { name: 'Practice complete!' });
    expect(api.POST).toHaveBeenCalledWith('/api/v1/topics/{key}/session', {
      params: { path: { key: 'food' } },
      body: {},
    });
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/lesson-sessions/{id}/complete', {
      params: { path: { id: '21' } },
      body: { responses: topic.exercises.map((_, i) => ({ attempts: [`t${i}`] })) },
      idempotencyKey: 'lesson-session-21',
    });
    expect(screen.getByText('+5 XP')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe(
      '/library/topics/food',
    );
  });

  it('goes back to the topic grid when it was not started from a page', async () => {
    start(topic);
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    for (let i = 0; i < 10; i++) {
      await answer(`t${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('heading', { name: 'Practice complete!' });
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe('/library/topics');
  });

  it('shows the beyond note once, dismissible, then teaches the new word first', async () => {
    start({
      ...topic,
      beyond: { levelCode: 'N4', unitTitle: 'Travel' },
      teachingCards: [card],
    });
    expect((await screen.findByRole('note')).textContent).toBe(
      "Some words here are beyond where you are on your path (the first is taught in N4, Travel). Go ahead if you're curious! Got it",
    );
    fireEvent.click(button('Got it'));
    expect(screen.queryByRole('note')).toBeNull();
    await startExercises();
    expect(await screen.findByText('Type t0')).toBeTruthy();
    // After the first exercise the note is not back.
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('shows the API problem when the session cannot start', async () => {
    show(
      jest.fn(() => Promise.reject({ error: { code: 'conflict', message: 'No', details: null } })),
      '/topic/food',
    );
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
  });
});

// FR-248: a component session, played by the same player and completed like a topic session.
describe('LessonPlayerPage component', () => {
  const session: ComponentSession = {
    id: 41,
    courseId: 4,
    component: '水',
    name: 'さんずい',
    expiresAt: '2026-11-24T00:00:00.000Z',
    sectionLevel: 'kana',
    plugin: 'ja',
    beyond: null,
    teachingCards: [],
    exercises: Array.from({ length: 10 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type c${i}`, answer: `c${i}` },
    })),
  };
  const result = { component: '水', accuracy: 100, xpEarned: 5, totalXp: 5, level: 1 };
  const start = (data: ComponentSession, from?: string) => {
    const entry = '/component/4/%E6%B0%B4';
    return show(
      jest.fn((path: string) =>
        Promise.resolve(
          path === '/api/v1/courses/{id}/components/{component}/session' ? data : result,
        ),
      ),
      from ? { pathname: entry, state: { from } } : entry,
    );
  };
  const play = async () => {
    for (let i = 0; i < 10; i++) {
      await answer(`c${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('heading', { name: 'Practice complete!' });
  };

  it('starts the decoded component, completes as a lesson session and goes back', async () => {
    const api = start(session, '/library/components/%E6%B0%B4');
    expect(await screen.findByRole('heading', { name: 'Practise: 水' })).toBeTruthy();
    screen.getByText('10 exercises on kanji that share this component. Earn XP.');
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(button('Start'));
    await play();
    expect(api.POST).toHaveBeenCalledWith('/api/v1/courses/{id}/components/{component}/session', {
      params: { path: { id: '4', component: '水' } },
      body: {},
    });
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/lesson-sessions/{id}/complete', {
      params: { path: { id: '41' } },
      body: { responses: session.exercises.map((_, i) => ({ attempts: [`c${i}`] })) },
      idempotencyKey: 'lesson-session-41',
    });
    screen.getByText('+5 XP');
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe(
      '/library/components/%E6%B0%B4',
    );
  });

  it('goes back to the component grid when it was not started from a page', async () => {
    start(session);
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await play();
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe(
      '/library/components',
    );
  });

  it('shows the beyond note once, dismissible, then teaches the new kanji first', async () => {
    start({
      ...session,
      beyond: { levelCode: 'N4', unitTitle: 'Travel' },
      teachingCards: [
        {
          item: kana,
          examples: [],
          words: [],
          strokeAnimation: false,
          facet: null,
          before: 0,
          refresher: false,
        },
      ],
    });
    expect((await screen.findByRole('note')).textContent).toBe(
      "Some kanji here are beyond where you are on your path (the first is taught in N4, Travel). Go ahead if you're curious! Got it",
    );
    fireEvent.click(button('Got it'));
    expect(screen.queryByRole('note')).toBeNull();
    await startExercises();
    expect(await screen.findByText('Type c0')).toBeTruthy();
    expect(screen.queryByRole('note')).toBeNull();
  });
});

// FR-254: a listening session, played by the same player and completed like a topic session.
describe('LessonPlayerPage listening', () => {
  const session: ListeningSession = {
    id: 51,
    courseId: 4,
    listening: true,
    levels: ['N5', 'N4'],
    expiresAt: '2026-11-24T00:00:00.000Z',
    sectionLevel: 'kana',
    plugin: 'ja',
    beyond: null,
    teachingCards: [],
    exercises: Array.from({ length: 10 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type l${i}`, answer: `l${i}` },
    })),
  };
  const result = { listening: true, accuracy: 100, xpEarned: 5, totalXp: 5, level: 1 };
  const start = (data: ListeningSession, from?: string) => {
    const entry = { pathname: '/listening/4', search: '?levels=N5,N4' };
    return show(
      jest.fn((path: string) =>
        Promise.resolve(path === '/api/v1/courses/{id}/listening-session' ? data : result),
      ),
      { ...entry, state: from ? { from } : null },
    );
  };
  const play = async () => {
    for (let i = 0; i < 10; i++) {
      await answer(`l${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('heading', { name: 'Practice complete!' });
  };

  it('starts with the picked levels, completes as a lesson session and goes back', async () => {
    const api = start(session, '/library');
    expect(await screen.findByRole('heading', { name: 'Listening practice' })).toBeTruthy();
    screen.getByText('10 listening exercises. The text shows after you answer. Earn XP.');
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(button('Start'));
    await play();
    expect(api.POST).toHaveBeenCalledWith('/api/v1/courses/{id}/listening-session', {
      params: { path: { id: '4' } },
      body: { levels: ['N5', 'N4'] },
    });
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/lesson-sessions/{id}/complete', {
      params: { path: { id: '51' } },
      body: { responses: session.exercises.map((_, i) => ({ attempts: [`l${i}`] })) },
      idempotencyKey: 'lesson-session-51',
    });
    screen.getByText('+5 XP');
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe('/library');
  });

  it('goes back to the Library when it was not started from a page', async () => {
    start(session);
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await play();
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe('/library');
  });

  it('hides what was said until the answer is checked, for listen-and-choose and dictation (FR-254, FR-045)', async () => {
    Object.assign(globalThis, {
      speechSynthesis: {
        getVoices: () => [{ lang: 'ja-JP', name: 'Kyoko' }],
        addEventListener() {},
        removeEventListener() {},
        speak() {},
        cancel() {},
      },
    });
    const audio = { text: '水', reading: 'みず', itemId: 3 };
    start({
      ...session,
      exercises: [
        {
          type: 'listen_choose',
          payload: {
            prompt: 'What does it mean?',
            audio,
            options: [
              { text: 'fire', itemId: 5 },
              { text: 'water', itemId: 3 },
              { text: 'rain', itemId: 6 },
              { text: 'river', itemId: 7 },
            ],
            correct: 1,
          },
        },
        {
          type: 'dictation',
          payload: {
            prompt: 'Type what you hear',
            audio,
            accept: [{ text: 'みず', tiles: [{ surface: 'みず', base: '水', reading: 'みず' }] }],
          },
        },
      ],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    const written = () => screen.queryByText('水');
    const reading = () => screen.queryByText('みず');

    fireEvent.click(await screen.findByRole('button', { name: /water/ }));
    expect([written(), reading()]).toEqual([null, null]);
    fireEvent.click(button('Check'));
    expect(written()).not.toBeNull();
    fireEvent.click(button('Continue'));

    fireEvent.change(await screen.findByRole('textbox', { name: 'Type what you hear' }), {
      target: { value: 'みず' },
    });
    // The answer typed is the reading itself, which the field shows; the heard text is not.
    expect([written(), reading()]).toEqual([null, null]);
    fireEvent.click(button('Check'));
    expect(written()).not.toBeNull();
    expect(reading()).not.toBeNull();
  });

  it('shows the beyond note once, dismissible, then teaches the new word first', async () => {
    start({
      ...session,
      beyond: { levelCode: 'N4', unitTitle: 'Travel' },
      teachingCards: [
        {
          item: kana,
          examples: [],
          words: [],
          strokeAnimation: false,
          facet: null,
          before: 0,
          refresher: false,
        },
      ],
    });
    expect((await screen.findByRole('note')).textContent).toBe(
      "Some words here are beyond where you are on your path (the first is taught in N4, Travel). Go ahead if you're curious! Got it",
    );
    fireEvent.click(button('Got it'));
    expect(screen.queryByRole('note')).toBeNull();
    await startExercises();
    expect(await screen.findByText('Type l0')).toBeTruthy();
    expect(screen.queryByRole('note')).toBeNull();
  });
});

// FR-246: a practice mode session, played by the same player and completed like a drill.
describe('LessonPlayerPage practice mode', () => {
  const mode: PracticeModeSession = {
    id: 31,
    practiceMode: true,
    courseId: 4,
    modeId: 'counters',
    modeTitle: 'Counters',
    expiresAt: '2026-11-24T00:00:00.000Z',
    plugin: 'ja',
    beyond: null,
    options: [],
    teachingCards: [],
    exercises: Array.from({ length: 10 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type m${i}`, answer: `m${i}` },
    })),
  };
  const result = { modeId: 'counters', accuracy: 100, xpEarned: 5, totalXp: 5, level: 1 };
  const start = (session: PracticeModeSession, from?: string) =>
    show(
      jest.fn((path: string) =>
        Promise.resolve(
          path === '/api/v1/courses/{id}/practice-modes/{mode}/session' ? session : result,
        ),
      ),
      from ? { pathname: '/practice/4/counters', state: { from } } : '/practice/4/counters',
    );
  const play = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    for (let i = 0; i < 10; i++) {
      await answer(`m${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('heading', { name: 'Practice complete!' });
  };

  it('names the mode, plays with no teaching cards, completes with XP and goes back', async () => {
    const api = start(mode, '/library');
    expect(await screen.findByRole('heading', { name: 'Counters' })).toBeTruthy();
    screen.getByText('10 exercises. Earn XP.');
    expect(screen.queryByRole('note')).toBeNull();
    await play();
    expect(api.POST).toHaveBeenCalledWith('/api/v1/courses/{id}/practice-modes/{mode}/session', {
      params: { path: { id: '4', mode: 'counters' } },
      body: {},
    });
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/lesson-sessions/{id}/complete', {
      params: { path: { id: '31' } },
      body: { responses: mode.exercises.map((_, i) => ({ attempts: [`m${i}`] })) },
      idempotencyKey: 'lesson-session-31',
    });
    expect(screen.getByText('+5 XP')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe('/library');
  });

  it('goes back to the Library when it was not started from a page', async () => {
    start(mode);
    await play();
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe('/library');
  });

  it('shows the beyond note once, dismissible, naming the recommended place', async () => {
    start({ ...mode, beyond: { levelCode: 'N5', unitTitle: 'Numbers' } });
    expect((await screen.findByRole('note')).textContent).toBe(
      "This is beyond where you are on your path (recommended from N5, Numbers). Go ahead if you're curious! Got it",
    );
    fireEvent.click(button('Got it'));
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(button('Start'));
    expect(await screen.findByText('Type m0')).toBeTruthy();
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('teaches the practice cards as given before the first exercise (FR-041)', async () => {
    start({
      ...mode,
      beyond: { levelCode: 'N5', unitTitle: 'Numbers' },
      teachingCards: [
        {
          term: '本',
          reading: '1本 いっぽん',
          meaning: 'long things',
          spoken: 'いっぽん',
          before: 0,
        },
        { term: '枚', reading: null, meaning: null, spoken: '', before: 0 },
      ],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Got it' }));
    fireEvent.click(button('Start'));
    expect(await screen.findByRole('heading', { name: 'New item 1 of 2' })).toBeTruthy();
    screen.getByText('本');
    screen.getByText('1本 いっぽん');
    screen.getByText('long things');
    fireEvent.click(button('Next'));
    expect(screen.getByRole('heading', { name: 'New item 2 of 2' })).toBeTruthy();
    screen.getByText('枚');
    expect(screen.queryByText('Reading')).toBeNull();
    fireEvent.click(button('Next'));
    expect(await screen.findByText('Type m0')).toBeTruthy();
  });

  // FR-267: a saying's card.
  it('shows the words and the labelled lines of a card that has them', async () => {
    const words = (text: string, reading: string) => ({
      text,
      tiles: [{ surface: text, base: text, reading }],
    });
    start({
      ...mode,
      teachingCards: [
        {
          term: '目がない',
          termTiles: words('目がない', 'めがない').tiles,
          reading: 'めがない',
          meaning: 'To love something',
          spoken: 'めがない',
          details: [
            { label: 'Word for word', text: 'To have no eyes' },
            { label: 'Example', text: 'I love sweets.', target: words('甘い', 'あまい') },
          ],
          before: 0,
        },
      ],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await screen.findByRole('heading', { name: 'New item 1 of 1' });
    expect(screen.getByText('Word for word').nextSibling!.textContent).toBe('To have no eyes');
    const example = screen.getByText('Example').nextElementSibling!;
    expect(example.getAttribute('lang')).toBe('ja');
    expect(example.textContent).toContain('甘');
    screen.getByText('I love sweets.');
  });

  // FR-249: the options picked on the Library page ride in the query and start the session.
  it('starts a session with the picked option ids from the URL', async () => {
    const api = show(
      jest.fn(() => Promise.resolve(mode)),
      '/practice/4/conjugation?options=te,ta',
    );
    await screen.findByRole('heading', { name: 'Counters' });
    expect(api.POST).toHaveBeenCalledWith('/api/v1/courses/{id}/practice-modes/{mode}/session', {
      params: { path: { id: '4', mode: 'conjugation' } },
      body: { options: ['te', 'ta'] },
    });
  });

  it('shows the formation table of an unlearned form, with its note, before the exercises', async () => {
    start({
      ...mode,
      beyond: { levelCode: 'N5', unitTitle: 'Verbs' },
      options: ['te'],
      teachingCards: [
        {
          term: 'Te-form',
          reading: null,
          meaning: null,
          spoken: '',
          before: 0,
          formation: [
            { wordType: 'る-verb', form: 'る → て', example: '食べる → 食べて (たべて)' },
            { wordType: 'irregular', form: 'く → って', example: '行く → 行って (いって)' },
          ],
        },
      ],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Got it' }));
    fireEvent.click(button('Start'));
    expect(await screen.findByRole('heading', { name: 'New item 1 of 1' })).toBeTruthy();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(within(table).getByRole('rowheader', { name: 'irregular' })).toBeTruthy();
    expect(within(table).getByText('行く → 行って (いって)').getAttribute('lang')).toBe('ja');
    fireEvent.click(button('Next'));
    expect(await screen.findByText('Type m0')).toBeTruthy();
  });

  it('shows the formation cards with no note when the pick has no unit beyond (always shown)', async () => {
    start({
      ...mode,
      options: ['te'],
      teachingCards: [{ term: 'Te-form', reading: null, meaning: null, spoken: '', before: 0 }],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(await screen.findByRole('heading', { name: 'New item 1 of 1' })).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows the API problem when the session cannot start', async () => {
    show(
      jest.fn(() => Promise.reject({ error: { code: 'not_found', message: 'No', details: null } })),
      '/practice/4/counters',
    );
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
  });
});

// FR-093 (owner decision on #76): an exercise's answer is not tappable until it is answered.
describe('LessonPlayerPage answer words', () => {
  it('shows the answer as tappable words only after the exercise is checked', async () => {
    const choice = {
      type: 'choice',
      payload: {
        prompt: 'Which word means “water”?',
        options: [
          { text: '水', itemId: 1 },
          { text: '火', itemId: 2 },
          { text: '木', itemId: 3 },
          { text: '金', itemId: 4 },
        ],
        correct: 0,
      },
    };
    const water = item(1, 'word', {
      written: '水',
      reading: 'みず',
      senses: [{ partsOfSpeech: ['n'], meanings: ['water'] }],
    });
    show(
      jest.fn((path: string) =>
        Promise.resolve(
          path === '/api/v1/define'
            ? { tiles: [water], phrases: [] }
            : { ...session, teachingCards: [], exercises: [choice, ...session.exercises.slice(1)] },
        ),
      ),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await screen.findByText('Which word means “water”?');
    const words = () => document.querySelectorAll('[lang="ja"] [role="button"]');
    expect(words()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /火/ }));
    fireEvent.click(button('Check'));
    // A second try is still unanswered.
    expect(words()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /木/ }));
    fireEvent.click(button('Check'));
    expect(screen.getByText('Options:')).toBeTruthy();
    expect([...words()].map((w) => w.textContent)).toEqual(['水', '火', '木', '金']);
    // Enter on a word opens its card and does not continue; the card has no library link,
    // which would leave the lesson.
    fireEvent.keyDown(words()[0]!, { key: 'Enter' });
    expect((await screen.findByRole('dialog', { name: 'Word card' })).textContent).toContain(
      'water',
    );
    expect(screen.getByText('Options:')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Open in library' })).toBeNull();
  });
});

// FR-054, Product Spec section 4: "my answer should be accepted" on a wrong answer's feedback bar.
describe('LessonPlayerPage answer reports', () => {
  // The dummy type grades against `answer`; an `accept` list makes it reportable like EX-04.
  const typed = (i: number) => ({
    type: TEST_EXERCISE_TYPE,
    payload: { prompt: `Type a${i}`, answer: `a${i}`, accept: [{ text: `a${i}`, tiles: [] }] },
  });
  const withAccept = { ...session, exercises: session.exercises.map((_, i) => typed(i)) };

  function respond(start: object, report: () => Promise<unknown> = () => Promise.resolve({})) {
    return jest.fn((path: string) =>
      path === '/api/v1/answer-reports'
        ? report()
        : Promise.resolve(path.endsWith('/sessions') || path.endsWith('/preview') ? start : {}),
    );
  }

  async function missTwice() {
    await startExercises();
    await answer('nope');
    expect(screen.queryByRole('button', { name: 'My answer should be accepted' })).toBeNull();
    await answer('still nope');
  }

  it('reports the final wrong answer with the session and exercise, once', async () => {
    const api = show(respond(withAccept));
    await missTwice();
    fireEvent.click(button('My answer should be accepted'));
    expect(await screen.findByText('Thanks! An author will look at your answer.')).toBeTruthy();
    expect(api.POST).toHaveBeenCalledWith('/api/v1/answer-reports', {
      body: {
        session: { kind: 'lesson', id: 7 },
        exercise: typed(0),
        answer: 'still nope',
      },
    });
    expect(screen.queryByRole('button', { name: 'My answer should be accepted' })).toBeNull();
    // The focused button is gone, so focus moves to Continue.
    expect(document.activeElement).toBe(button('Continue'));

    // The next exercise starts without a report.
    fireEvent.click(button('Continue'));
    await answer('a1');
    expect(screen.queryByText('Thanks! An author will look at your answer.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'My answer should be accepted' })).toBeNull();
  });

  it('says why a report failed and lets the learner try again', async () => {
    const failing = jest
      .fn<Promise<unknown>, []>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({});
    show(respond(withAccept, failing));
    await missTwice();
    fireEvent.click(button('My answer should be accepted'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.click(button('My answer should be accepted'));
    expect(await screen.findByText('Thanks! An author will look at your answer.')).toBeTruthy();
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it('offers no report on exercises without an accept list', async () => {
    show(respond(session));
    await missTwice();
    expect(screen.getByText(/The answer is: a0/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'My answer should be accepted' })).toBeNull();
  });

  it('offers no report in a practice mode session, whose exercises are generated', async () => {
    const practice: PracticeModeSession = {
      id: 31,
      practiceMode: true,
      courseId: 4,
      modeId: 'counters',
      modeTitle: 'Counters',
      expiresAt: '2026-11-24T00:00:00.000Z',
      plugin: 'ja',
      beyond: null,
      options: [],
      teachingCards: [],
      exercises: Array.from({ length: 10 }, (_, i) => typed(i)),
    };
    show(
      jest.fn(() => Promise.resolve(practice)),
      '/practice/4/counters',
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await answer('nope');
    await answer('still nope');
    expect(screen.getByText(/The answer is: a0/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'My answer should be accepted' })).toBeNull();
  });

  it('offers no report in a preview, which has no session', async () => {
    const preview: Partial<LessonSession> = { ...withAccept };
    delete preview.id;
    show(respond(preview), '/authoring/lessons/3/preview');
    await missTwice();
    expect(screen.getByText(/The answer is: a0/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'My answer should be accepted' })).toBeNull();
  });
});

// FR-250: a study list session: learned items only, no teaching cards, completed like a drill.
describe('LessonPlayerPage study list', () => {
  const listSession: StudyListSession = {
    id: 31,
    studyList: true,
    studyListId: 4,
    studyListName: 'Food',
    expiresAt: '2026-11-24T00:00:00.000Z',
    sectionLevel: 'N5',
    plugin: 'ja',
    teachingCards: [],
    exercises: Array.from({ length: 10 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type l${i}`, answer: `l${i}` },
    })),
  };
  const result = { studyListId: 4, accuracy: 100, xpEarned: 5, totalXp: 5, level: 1 };
  const start = (from?: string) =>
    show(
      jest.fn((path: string) =>
        Promise.resolve(path === '/api/v1/study-lists/{id}/practice' ? listSession : result),
      ),
      from ? { pathname: '/study-list/4', state: { from } } : '/study-list/4',
    );
  async function finish() {
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    for (let i = 0; i < 10; i++) {
      await answer(`l${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('heading', { name: 'Practice complete!' });
  }

  it('names the list, goes straight to the exercises, shows XP and goes back to the list', async () => {
    const api = start('/library/lists/4');
    expect(await screen.findByRole('heading', { name: 'Practise: Food' })).toBeTruthy();
    screen.getByText('10 exercises on the items you have learned. Earn XP.');
    await finish();
    expect(api.POST).toHaveBeenCalledWith('/api/v1/study-lists/{id}/practice', {
      params: { path: { id: '4' } },
      body: {},
    });
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/lesson-sessions/{id}/complete', {
      params: { path: { id: '31' } },
      body: { responses: listSession.exercises.map((_, i) => ({ attempts: [`l${i}`] })) },
      idempotencyKey: 'lesson-session-31',
    });
    screen.getByText('+5 XP');
    // A list session teaches nothing, so the results offer no "Add to list".
    expect(screen.queryByRole('heading', { name: 'Taught in this lesson' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe(
      '/library/lists/4',
    );
  });

  it('goes back to the lists when it was not started from a page', async () => {
    start();
    await finish();
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe('/library/lists');
  });

  it('shows the API problem when the session cannot start', async () => {
    show(
      jest.fn(() => Promise.reject({ error: { code: 'conflict', message: 'No', details: null } })),
      '/study-list/4',
    );
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
  });

  // FR-250: a lesson's results list the items it taught, each with "Add to list".
  it('offers Add to list for the items a finished lesson taught', async () => {
    const api = {
      POST: jest.fn((path: string) =>
        Promise.resolve(path === '/api/v1/lessons/{id}/sessions' ? session : completion),
      ),
      GET: jest.fn(() =>
        Promise.resolve({ settings: { activeCourseId: 3 }, id: 1, role: 'learner' }),
      ),
      PUT: jest.fn(() => Promise.resolve()),
    };
    render(
      <ApiContext.Provider value={api as unknown as ApiClient}>
        <AppThemeProvider>
          <SessionProvider>
            <MemoryRouter initialEntries={['/lesson/3']}>
              <Routes>
                <Route path="/lesson/:lessonId" element={<LessonPlayerPage mode="lesson" />} />
              </Routes>
            </MemoryRouter>
          </SessionProvider>
        </AppThemeProvider>
      </ApiContext.Provider>,
    );
    await startExercises();
    for (let i = 0; i < 10; i++) {
      await answer(`a${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('heading', { name: 'Taught in this lesson' });
    await screen.findByRole('button', { name: 'Add to list: あ' });
  });
});

// FR-252: a character practice session, played by the same player and completed like a topic session.
describe('LessonPlayerPage characters', () => {
  const session: CharacterPracticeSession = {
    id: 51,
    courseId: 4,
    script: 'hiragana',
    title: 'Hiragana',
    expiresAt: '2026-11-24T00:00:00.000Z',
    sectionLevel: 'kana',
    plugin: 'ja',
    beyond: null,
    teachingCards: [],
    exercises: Array.from({ length: 10 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type c${i}`, answer: `c${i}` },
    })),
  };
  const result = { script: 'hiragana', accuracy: 100, xpEarned: 5, totalXp: 5, level: 1 };
  const start = (from?: string) => {
    const entry = '/characters/4/hiragana';
    return show(
      jest.fn((path: string) =>
        Promise.resolve(
          path === '/api/v1/courses/{id}/character-practice/{script}/session' ? session : result,
        ),
      ),
      from ? { pathname: entry, state: { from } } : entry,
    );
  };
  const play = async () => {
    for (let i = 0; i < 10; i++) {
      await answer(`c${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('heading', { name: 'Practice complete!' });
  };

  it('starts the script, completes as a lesson session and goes back', async () => {
    const api = start('/library/kana');
    expect(await screen.findByRole('heading', { name: 'Hiragana practice' })).toBeTruthy();
    screen.getByText('10 exercises on characters you have learned. Earn XP.');
    fireEvent.click(button('Start'));
    await play();
    expect(api.POST).toHaveBeenCalledWith(
      '/api/v1/courses/{id}/character-practice/{script}/session',
      { params: { path: { id: '4', script: 'hiragana' } }, body: {} },
    );
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/lesson-sessions/{id}/complete', {
      params: { path: { id: '51' } },
      body: { responses: session.exercises.map((_, i) => ({ attempts: [`c${i}`] })) },
      idempotencyKey: 'lesson-session-51',
    });
    screen.getByText('+5 XP');
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe('/library/kana');
  });

  it('goes back to the kanji library when it was not started from a page', async () => {
    start();
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await play();
    expect(screen.getByRole('link', { name: 'Done' }).getAttribute('href')).toBe('/library/kanji');
  });
});

// FR-253: a story's questions, played by the same player; leaving goes back to the story.
describe('LessonPlayerPage story', () => {
  const KEY = 'ja-en:story:water';
  const storySession: StorySession = {
    id: 31,
    story: true,
    storyKey: KEY,
    storyTitle: 'Water',
    expiresAt: '2026-11-24T00:00:00.000Z',
    plugin: 'ja',
    exercises: Array.from({ length: 3 }, (_, i) => ({
      type: TEST_EXERCISE_TYPE,
      payload: { prompt: `Type q${i}`, answer: `q${i}` },
    })),
  } as unknown as StorySession;
  const result = { storyKey: KEY, accuracy: 100, xpEarned: 5, totalXp: 5, level: 1 };
  const start = (from?: string) =>
    show(
      jest.fn((path: string) =>
        Promise.resolve(path === '/api/v1/stories/{key}/session' ? storySession : result),
      ),
      from ? { pathname: `/story/${KEY}`, state: { from } } : `/story/${encodeURIComponent(KEY)}`,
    );

  it('starts from the story, names it, completes with XP and Done replaces the story page', async () => {
    const api = start('/library/stories/elsewhere');
    expect(await screen.findByRole('heading', { name: 'Questions: Water' })).toBeTruthy();
    screen.getByText('3 questions about the story. Earn XP.');
    expect(screen.queryByRole('note')).toBeNull();
    expect(api.POST).toHaveBeenCalledWith('/api/v1/stories/{key}/session', {
      params: { path: { key: KEY } },
      body: {},
    });
    fireEvent.click(button('Start'));
    for (let i = 0; i < 3; i++) {
      await answer(`q${i}`);
      fireEvent.click(button('Continue'));
    }
    await screen.findByRole('heading', { name: 'Practice complete!' });
    expect(api.POST).toHaveBeenLastCalledWith('/api/v1/lesson-sessions/{id}/complete', {
      params: { path: { id: '31' } },
      body: { responses: storySession.exercises.map((_, i) => ({ attempts: [`q${i}`] })) },
      idempotencyKey: 'lesson-session-31',
    });
    screen.getByText('+5 XP');
    // Always the story itself, not where the learner came from.
    const done = screen.getByRole('link', { name: 'Done' });
    expect(done.getAttribute('href')).toBe(`/library/stories/${encodeURIComponent(KEY)}`);
    fireEvent.click(done);
    await screen.findByText('story via REPLACE');
  });

  it('plays a real choice question: a miss retries, the first-round attempt is sent and the server accuracy shown', async () => {
    const choice = {
      type: 'choice',
      payload: {
        prompt: 'Which word means “water”?',
        options: [
          { text: '水', itemId: 1 },
          { text: '火', itemId: 2 },
          { text: '木', itemId: 3 },
          { text: '金', itemId: 4 },
        ],
        correct: 0,
      },
    };
    const api = show(
      jest.fn((path: string) =>
        Promise.resolve(
          path === '/api/v1/stories/{key}/session'
            ? { ...storySession, exercises: [choice] }
            : { ...result, accuracy: 0 },
        ),
      ),
      `/story/${encodeURIComponent(KEY)}`,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await screen.findByText('Which word means “water”?');
    // A miss gets a second try; missing that too sends the question to the retry round.
    fireEvent.click(screen.getByRole('button', { name: /火/ }));
    fireEvent.click(button('Check'));
    fireEvent.click(screen.getByRole('button', { name: /木/ }));
    fireEvent.click(button('Check'));
    fireEvent.click(button('Continue'));
    // The retry round: the same question again.
    await screen.findByText('Which word means “water”?');
    fireEvent.click(screen.getByRole('button', { name: /水/ }));
    fireEvent.click(button('Check'));
    fireEvent.click(button('Continue'));
    expect(await screen.findByText('Accuracy 0%')).toBeTruthy();
    const [, options] = api.POST.mock.calls.at(-1)!;
    expect(api.POST.mock.calls.at(-1)![0]).toBe('/api/v1/lesson-sessions/{id}/complete');
    expect(options.body.responses).toHaveLength(1);
    expect(options.body.responses[0].attempts).toHaveLength(2); // first round only, not the retry
  });

  it('Leave goes back to the story, replacing the questions page', async () => {
    start();
    await screen.findByRole('heading', { name: 'Questions: Water' });
    const close = screen.getByRole('link', { name: 'Leave lesson' });
    expect(close.getAttribute('href')).toBe(`/library/stories/${encodeURIComponent(KEY)}`);
    fireEvent.click(close);
    await screen.findByText('story via REPLACE');
  });

  it('shows the API problem when the questions cannot start', async () => {
    show(
      jest.fn(() => Promise.reject({ error: { code: 'not_found', message: 'No', details: null } })),
      `/story/${encodeURIComponent(KEY)}`,
    );
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
  });
});
