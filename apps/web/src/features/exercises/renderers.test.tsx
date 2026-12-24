import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  CHOICE_TYPE,
  CONJUGATE_TYPE,
  DICTATION_TYPE,
  FILL_BLANK_TYPE,
  gradeResponse,
  learnerSettingsSchema,
  LISTEN_CHOOSE_TYPE,
  MATCH_PAIRS_TYPE,
  PICK_PART_TYPE,
  READING_IN_CONTEXT_TYPE,
  REORDER_TYPE,
  TYPED_ANSWER_TYPE,
  WORD_BANK_TYPE,
} from '@manabi/core';
import type { Exercise } from '@manabi/core';
import { japanese as plugin } from '@manabi/lang-ja';
import '../../i18n';
import * as session from '../../state/session';
import { ExerciseRendererHarness } from './ExerciseRendererHarness';
import './renderers';

// FR-042 (EX-01 to EX-06), FR-043 (EX-09, EX-10) and IF-03: the registered renderers report answers the shared grader
// accepts, by tap and by keyboard, with tap targets of at least 44 px.

// The renderers load on first use, and Jest compiles them then. On a busy machine that took longer
// than the second a query waits, so the first test failed. Load them before any test is timed.
beforeAll(
  () =>
    Promise.all([
      import('./ChoiceRenderer'),
      import('./ConjugateRenderer'),
      import('./DictationRenderer'),
      import('./FillBlankRenderer'),
      import('./ListenChooseRenderer'),
      import('./MatchPairsRenderer'),
      import('./ReadingInContextRenderer'),
      import('./ReorderRenderer'),
      import('./TypedAnswerRenderer'),
      import('./WordBankRenderer'),
    ]),
  60_000,
);

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

function renderExercise(exercise: Exercise) {
  const onAnswer = jest.fn();
  const { rerender } = render(
    <ExerciseRendererHarness exercise={exercise} plugin={plugin} onAnswer={onAnswer} />,
  );
  const check = () =>
    rerender(
      <ExerciseRendererHarness exercise={exercise} plugin={plugin} onAnswer={onAnswer} checked />,
    );
  const result = () => gradeResponse(exercise, { attempts: [onAnswer.mock.lastCall?.[0]] }, plugin);
  const grade = () => result().result;
  return { onAnswer, grade, result, check };
}

const choice: Exercise = {
  type: CHOICE_TYPE,
  payload: {
    prompt: '水',
    options: [{ text: 'fire' }, { text: 'water' }, { text: 'tree' }, { text: 'gold' }],
    correct: 1,
  },
};

describe('EX-01 choice renderer', () => {
  // Also when a test fails, so that it cannot fail the next one.
  afterEach(() => jest.restoreAllMocks());

  // WCAG 2.1.4: a single-key shortcut can be turned off.
  it('ignores the number keys when the learner has turned them off', async () => {
    jest
      .spyOn(session, 'useSettings')
      .mockReturnValue(learnerSettingsSchema.parse({ answerShortcuts: false }));
    const { onAnswer } = renderExercise(choice);
    const gold = await screen.findByRole('button', { name: 'gold' });
    expect(gold.hasAttribute('aria-keyshortcuts')).toBe(false);
    fireEvent.keyDown(window, { key: '4' });
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it('selects an option by click', async () => {
    const { onAnswer, grade } = renderExercise(choice);
    const water = await screen.findByRole('button', { name: 'water' });
    fireEvent.click(water);
    expect(onAnswer).toHaveBeenLastCalledWith(1);
    expect(water.getAttribute('aria-pressed')).toBe('true');
    expect(grade()).toBe('correct');
    expect(parseInt(getComputedStyle(water).minHeight)).toBeGreaterThanOrEqual(44);
  });

  it('selects options with keys 1 to 4 and ignores other keys', async () => {
    const { onAnswer, grade } = renderExercise(choice);
    await screen.findByRole('button', { name: 'gold' });
    fireEvent.keyDown(window, { key: '5' });
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: '4' });
    expect(onAnswer).toHaveBeenLastCalledWith(3);
    expect(grade()).toBe('wrong');
    fireEvent.keyDown(window, { key: '2' });
    expect(onAnswer).toHaveBeenLastCalledWith(1);
    expect(screen.getByRole('button', { name: 'water' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('a word in a prompt (FR-138, #453)', () => {
  const promptWord = {
    text: 'なつ',
    reading: 'natsu',
    meaning: 'summer, summertime',
    spoken: 'なつ',
    itemId: 7,
  };
  const asked: Exercise = {
    type: CHOICE_TYPE,
    payload: { ...(choice.payload as object), prompt: 'What does なつ mean?', promptWord },
  };
  const open = async () => {
    const word = await screen.findByRole('button', { name: 'なつ' });
    fireEvent.click(word);
    return { word, popover: within(screen.getByRole('dialog', { name: 'About なつ' })) };
  };

  it('opens a popover with the reading and both playback buttons, the meaning hidden', async () => {
    renderExercise(asked);
    const { word, popover } = await open();
    expect(word.getAttribute('aria-expanded')).toBe('true');
    expect(getComputedStyle(word).textDecoration).toBe('underline dashed');
    expect(popover.getByText('natsu')).toBeTruthy();
    expect(popover.getByRole('button', { name: 'Play word' })).toBeTruthy();
    expect(popover.getByRole('button', { name: 'Play word slowly' })).toBeTruthy();
    expect(screen.queryByText('summer, summertime')).toBeNull();
    fireEvent.click(popover.getByRole('button', { name: 'Show meaning' }));
    expect(popover.getByText('summer, summertime')).toBeTruthy();
    fireEvent.click(popover.getByRole('button', { name: 'Hide meaning' }));
    expect(screen.queryByText('summer, summertime')).toBeNull();
  });

  it('closes on Escape, giving focus back to the word, and hides the meaning again', async () => {
    renderExercise(asked);
    const { word, popover } = await open();
    fireEvent.click(popover.getByRole('button', { name: 'Show meaning' }));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(word);
    await open();
    expect(screen.queryByText('summer, summertime')).toBeNull();
  });

  it('closes on a click outside it, not on one inside', async () => {
    renderExercise(asked);
    const { popover } = await open();
    fireEvent.pointerDown(popover.getByText('natsu'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'water' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('works in a typed answer, and a prompt without a word stays plain text', async () => {
    renderExercise({
      type: TYPED_ANSWER_TYPE,
      payload: {
        prompt: 'What does なつ mean?',
        promptWord: { ...promptWord, reading: null },
        answerLanguage: 'base',
        accept: [{ text: 'summer', tiles: [] }],
      },
    });
    await open();
    expect(screen.queryByText('natsu')).toBeNull();
    cleanup();
    renderExercise(choice);
    await screen.findByRole('button', { name: 'water' });
    expect(screen.queryByRole('button', { name: '水' })).toBeNull();
  });
});

const kana = ['あ', 'い', 'う', 'え', 'お'];
const romaji = ['a', 'i', 'u', 'e', 'o'];
const matchPairs: Exercise = {
  type: MATCH_PAIRS_TYPE,
  payload: { pairs: kana.map((term, i) => ({ term, match: romaji[i] })) },
};

describe('EX-02 match pairs renderer', () => {
  it('retries wrong pairings and completes after 5 correct pairs', async () => {
    const { onAnswer, grade } = renderExercise(matchPairs);
    const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
    await screen.findByRole('button', { name: 'あ' });

    tap('あ');
    tap('i');
    expect(screen.getByRole('status').textContent).toBe('Not a pair. Try again.');
    // Either side can be tapped first; a matched pair can no longer be tapped.
    tap('i');
    tap('い');
    expect(screen.getByRole('status').textContent).toBe('い and i match. 1 of 5 pairs found.');
    expect(screen.getByRole('button', { name: /い/ }).getAttribute('aria-disabled')).toBe('true');
    kana.forEach((term, i) => {
      if (i === 1) return;
      expect(onAnswer).not.toHaveBeenCalled();
      tap(term);
      tap(romaji[i]!);
    });
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(grade()).toBe('correct');
  });

  describe('speech (FR-137, #452)', () => {
    const jaVoice = { lang: 'ja-JP' } as SpeechSynthesisVoice;
    let played: string[];
    let paused: string[];
    let play: jest.Mock;
    let speak: jest.Mock;
    const withItems: Exercise = {
      type: MATCH_PAIRS_TYPE,
      payload: {
        pairs: kana.map((term, i) => ({ term, match: romaji[i], itemId: i === 4 ? null : i + 1 })),
      },
    };
    const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

    beforeEach(() => {
      played = [];
      paused = [];
      play = jest.fn().mockResolvedValue(undefined);
      speak = jest.fn();
      Object.assign(globalThis, {
        speechSynthesis: {
          getVoices: () => [jaVoice],
          speak,
          cancel() {},
          addEventListener() {},
          removeEventListener() {},
        },
        SpeechSynthesisUtterance: function (this: { text: string }, text: string) {
          this.text = text;
        },
        Audio: function (this: { play: jest.Mock; pause(): void }, src: string) {
          played.push(src);
          this.play = play;
          this.pause = () => void paused.push(src);
        },
      });
    });
    afterEach(() => {
      for (const name of ['speechSynthesis', 'SpeechSynthesisUtterance', 'Audio']) {
        Reflect.deleteProperty(globalThis, name);
      }
    });

    it("plays a tapped term's clip and stops the one before it", async () => {
      renderExercise(withItems);
      await screen.findByRole('button', { name: 'あ' });
      tap('あ');
      await waitFor(() => expect(played).toEqual(['/api/v1/media/audio/item/1']));
      tap('い');
      await waitFor(() => expect(played).toHaveLength(2));
      expect(played[1]).toBe('/api/v1/media/audio/item/2');
      expect(paused).toEqual(['/api/v1/media/audio/item/1']);
      expect(speak).not.toHaveBeenCalled();
    });

    it('uses the device voice when the clip cannot play', async () => {
      play.mockRejectedValue(new Error('NotSupportedError'));
      renderExercise(withItems);
      await screen.findByRole('button', { name: 'あ' });
      tap('あ');
      await waitFor(() => expect(speak).toHaveBeenCalled());
      expect(speak.mock.calls[0]![0]).toMatchObject({ text: 'あ', voice: jaVoice });
    });

    it('is silent for meanings and for terms without an item', async () => {
      renderExercise(withItems);
      await screen.findByRole('button', { name: 'a' });
      tap('a');
      tap('お');
      await Promise.resolve();
      expect(played).toEqual([]);
      expect(speak).not.toHaveBeenCalled();
    });
  });
});

const tile = (surface: string) => ({ surface, base: surface, reading: surface });
const wordBank: Exercise = {
  type: WORD_BANK_TYPE,
  payload: {
    prompt: 'I am a student',
    answer: { text: '私は学生です', tiles: [tile('私は'), tile('学生'), tile('です')] },
    distractors: [tile('先生')],
    acceptedOrders: [[0, 1, 2]],
  },
};

describe('EX-03 word bank renderer', () => {
  const answerRow = () => within(screen.getByRole('group', { name: 'Your answer' }));
  const bankRow = () => within(screen.getByRole('group', { name: 'Word bank' }));
  const answerText = () =>
    answerRow()
      .queryAllByRole('button')
      .map((b) => b.textContent);

  it('adds, removes and reorders tiles by tap', async () => {
    const { onAnswer, grade } = renderExercise(wordBank);
    await screen.findByRole('group', { name: 'Word bank' });
    const tapBank = (name: string) => fireEvent.click(bankRow().getByRole('button', { name }));

    tapBank('学生');
    tapBank('私は');
    tapBank('です');
    expect(answerText()).toEqual(['学生', '私は', 'です']);
    expect(grade()).toBe('wrong');
    // A used bank tile does nothing; tapping an answer tile puts it back.
    tapBank('学生');
    fireEvent.click(answerRow().getByRole('button', { name: '学生' }));
    expect(answerText()).toEqual(['私は', 'です']);
    tapBank('学生');
    expect(answerText()).toEqual(['私は', 'です', '学生']);
    fireEvent.click(answerRow().getByRole('button', { name: 'です' }));
    tapBank('です');
    expect(answerText()).toEqual(['私は', '学生', 'です']);
    expect(onAnswer).toHaveBeenLastCalledWith([0, 1, 2]);
    expect(grade()).toBe('correct');
  });

  it('adds, removes and reorders tiles by keyboard, keeping focus', async () => {
    const { onAnswer, grade } = renderExercise(wordBank);
    await screen.findByRole('group', { name: 'Word bank' });
    const press = (element: HTMLElement, key: string) => {
      element.focus();
      fireEvent.keyDown(element, { key });
      // Native buttons click on Enter and Space; jsdom does not, so click as the browser would.
      if (key === 'Enter') fireEvent.click(element);
    };

    press(bankRow().getByRole('button', { name: 'です' }), 'Enter');
    press(bankRow().getByRole('button', { name: '私は' }), 'Enter');
    press(bankRow().getByRole('button', { name: '学生' }), 'Enter');
    expect(answerText()).toEqual(['です', '私は', '学生']);

    press(answerRow().getByRole('button', { name: 'です' }), 'ArrowRight');
    expect(answerText()).toEqual(['私は', 'です', '学生']);
    expect(document.activeElement?.textContent).toBe('です');
    press(answerRow().getByRole('button', { name: 'です' }), 'ArrowRight');
    press(answerRow().getByRole('button', { name: 'です' }), 'ArrowRight');
    expect(answerText()).toEqual(['私は', '学生', 'です']);
    expect(grade()).toBe('correct');

    press(answerRow().getByRole('button', { name: '私は' }), 'ArrowLeft');
    expect(answerText()).toEqual(['私は', '学生', 'です']);
    press(answerRow().getByRole('button', { name: '学生' }), 'Enter');
    expect(answerText()).toEqual(['私は', 'です']);
    expect(document.activeElement).toBe(bankRow().getByRole('button', { name: '学生' }));
    expect(onAnswer).toHaveBeenLastCalledWith([0, 2]);
  });
});

const typed = (answerLanguage: 'target' | 'base', prompt: string, text: string): Exercise => ({
  type: TYPED_ANSWER_TYPE,
  payload: { prompt, answerLanguage, accept: [{ text, tiles: [] }] },
});

describe('EX-04 typed answer renderer', () => {
  it('converts romaji to kana in a target-language answer', async () => {
    const { onAnswer, grade } = renderExercise(typed('target', 'Type the reading of 水', 'みず'));
    const input = (await screen.findByRole('textbox', {
      name: 'Type the reading of 水',
    })) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'mizu' } });
    expect(input.value).toBe('みず');
    expect(onAnswer).toHaveBeenLastCalledWith('みず');
    expect(grade()).toBe('correct');
    expect(getComputedStyle(input).minHeight).toBe('44px');
  });

  it('keeps an English answer as typed and gives the spelling note on a near-miss', async () => {
    const { onAnswer, result } = renderExercise(typed('base', 'What does 水 mean?', 'water'));
    const input = (await screen.findByRole('textbox', {
      name: 'What does 水 mean?',
    })) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'watr' } });
    expect(input.value).toBe('watr');
    expect(onAnswer).toHaveBeenLastCalledWith('watr');
    expect(result()).toEqual({ result: 'near-miss', hint: 'Watch your spelling' });
    fireEvent.change(input, { target: { value: 'The Water' } });
    expect(result()).toEqual({ result: 'correct' });
  });
});

const fillBlank = (options?: string[]): Exercise => ({
  type: FILL_BLANK_TYPE,
  payload: {
    prompt: 'I am a student',
    before: '私',
    after: '学生です',
    accept: [{ text: 'は', tiles: [tile('は')] }],
    ...(options && { options }),
  },
});

describe('EX-05 fill the blank renderer', () => {
  it('fills a chosen blank into the sentence', async () => {
    const { onAnswer, grade } = renderExercise(fillBlank(['を', 'は', 'に']));
    const wa = await screen.findByRole('button', { name: 'は' });
    fireEvent.click(screen.getByRole('button', { name: 'を' }));
    expect(onAnswer).toHaveBeenLastCalledWith('を');
    expect(grade()).toBe('wrong');
    fireEvent.click(wa);
    expect(wa.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('私', { exact: false }).textContent).toBe('私は学生です');
    expect(grade()).toBe('correct');
    expect(getComputedStyle(wa).minHeight).toBe('44px');
  });

  it('types a blank with romaji-to-kana input', async () => {
    const { onAnswer, grade } = renderExercise(fillBlank());
    const input = (await screen.findByRole('textbox', {
      name: 'Missing word',
    })) as HTMLInputElement;
    expect(screen.queryByRole('button')).toBeNull();
    fireEvent.change(input, { target: { value: 'ha' } });
    expect(input.value).toBe('は');
    expect(onAnswer).toHaveBeenLastCalledWith('は');
    expect(grade()).toBe('correct');
  });
});

const reorder: Exercise = {
  type: REORDER_TYPE,
  payload: {
    prompt: 'I drink coffee every morning',
    answer: {
      text: '私は毎朝コーヒーを飲みます',
      tiles: [tile('私は'), tile('毎朝'), tile('コーヒーを'), tile('飲みます')],
    },
    acceptedOrders: [
      [0, 1, 2, 3],
      [1, 0, 2, 3],
    ],
  },
};

describe('EX-06 reorder renderer', () => {
  // Math.random 0 makes the shuffle [1, 2, 3, 0]: 毎朝 コーヒーを 飲みます 私は.
  beforeEach(() => jest.spyOn(Math, 'random').mockReturnValue(0));
  afterEach(() => jest.restoreAllMocks());
  const chunks = () =>
    within(screen.getByRole('group', { name: 'Sentence pieces' }))
      .getAllByRole('button')
      .map((b) => b.firstElementChild!.textContent);
  // Each chunk is named with its position, e.g. "私は 4 of 4".
  const chunk = (text: string) => screen.getByRole('button', { name: new RegExp(`^${text}`) });

  it('starts shuffled and reports the order, which is the answer', async () => {
    const { onAnswer, grade } = renderExercise(reorder);
    await screen.findByRole('group', { name: 'Sentence pieces' });
    expect(chunks()).toEqual(['毎朝', 'コーヒーを', '飲みます', '私は']);
    expect(onAnswer).toHaveBeenLastCalledWith([1, 2, 3, 0]);
    expect(grade()).toBe('wrong');
    expect(getComputedStyle(chunk('私は')).minHeight).toBe('44px');
  });

  it('moves a focused chunk with the arrow keys, keeping focus, to any accepted order', async () => {
    const { onAnswer, grade } = renderExercise(reorder);
    await screen.findByRole('group', { name: 'Sentence pieces' });
    const press = (name: string, key: string) => {
      chunk(name).focus();
      fireEvent.keyDown(chunk(name), { key });
    };

    press('私は', 'ArrowRight');
    expect(chunks()).toEqual(['毎朝', 'コーヒーを', '飲みます', '私は']);
    press('私は', 'ArrowLeft');
    press('私は', 'ArrowLeft');
    expect(document.activeElement).toBe(chunk('私は'));
    expect(chunk('私は').textContent).toContain('2 of 4');
    expect(chunks()).toEqual(['毎朝', '私は', 'コーヒーを', '飲みます']);
    expect(onAnswer).toHaveBeenLastCalledWith([1, 0, 2, 3]);
    expect(grade()).toBe('correct');
    press('私は', 'ArrowLeft');
    expect(chunks()).toEqual(['私は', '毎朝', 'コーヒーを', '飲みます']);
    expect(grade()).toBe('correct');
  });

  // WCAG 2.5.7: a way that needs neither a drag nor the arrow keys.
  it('moves a chunk by choosing it, then its new place', async () => {
    const { onAnswer } = renderExercise(reorder);
    await screen.findByRole('group', { name: 'Sentence pieces' });
    fireEvent.click(chunk('私は'));
    expect(chunk('私は').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chunk('毎朝'));
    expect(chunks()).toEqual(['私は', '毎朝', 'コーヒーを', '飲みます']);
    expect(onAnswer).toHaveBeenLastCalledWith([0, 1, 2, 3]);
    expect(chunk('私は').getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement).toBe(chunk('私は'));
    // A second click on the same chunk puts it back down.
    fireEvent.click(chunk('私は'));
    fireEvent.click(chunk('私は'));
    expect(chunk('私は').getAttribute('aria-pressed')).toBe('false');
  });

  it('drags a chunk past each target middle, never swapping back under a wide target', async () => {
    const { onAnswer, grade } = renderExercise(reorder);
    await screen.findByRole('group', { name: 'Sentence pieces' });
    // jsdom has no layout or PointerEvent: lay the chunks out in one row with these widths.
    window.PointerEvent ??= class extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
      }
    } as unknown as typeof PointerEvent;
    Element.prototype.setPointerCapture = jest.fn();
    const widths: Record<string, number> = { 毎朝: 100, コーヒーを: 200, 飲みます: 200, 私は: 60 };
    const width = (el: Element) => widths[el.firstElementChild?.textContent ?? ''] ?? 0;
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      let left = 0;
      for (let el = this.previousElementSibling; el; el = el.previousElementSibling) {
        left += width(el);
      }
      return { left, width: width(this) } as DOMRect;
    });
    document.elementFromPoint = (x: number) =>
      screen.getAllByRole('button').find((b) => {
        const { left } = b.getBoundingClientRect();
        return x >= left && x < left + width(b);
      }) ?? null;
    const dragged = chunk('私は');
    const moveTo = (clientX: number, times = 1) => {
      for (let i = 0; i < times; i++) fireEvent.pointerMove(dragged, { pointerId: 1, clientX });
    };

    // Only the primary button starts a drag.
    fireEvent.pointerDown(dragged, { pointerId: 1, button: 2 });
    expect(dragged.getAttribute('data-dragging')).toBe('false');
    fireEvent.pointerDown(dragged, { pointerId: 1, button: 0 });
    expect(dragged.getAttribute('data-dragging')).toBe('true');

    // 飲みます spans 300 to 500: nothing moves until the pointer passes its middle.
    moveTo(450);
    expect(chunks()).toEqual(['毎朝', 'コーヒーを', '飲みます', '私は']);
    moveTo(350);
    expect(chunks()).toEqual(['毎朝', 'コーヒーを', '私は', '飲みます']);
    // コーヒーを (100 to 300) stays under the pointer over several moves short of its middle.
    moveTo(250, 3);
    expect(chunks()).toEqual(['毎朝', 'コーヒーを', '私は', '飲みます']);
    moveTo(150);
    expect(chunks()).toEqual(['毎朝', '私は', 'コーヒーを', '飲みます']);
    // Back over the wide コーヒーを, now 160 to 360: it does not flip back and forth.
    moveTo(200, 3);
    expect(chunks()).toEqual(['毎朝', '私は', 'コーヒーを', '飲みます']);
    moveTo(40);
    fireEvent.pointerUp(dragged, { pointerId: 1 });
    expect(chunks()).toEqual(['私は', '毎朝', 'コーヒーを', '飲みます']);
    expect(dragged.getAttribute('data-dragging')).toBe('false');
    expect(onAnswer).toHaveBeenLastCalledWith([0, 1, 2, 3]);
    expect(grade()).toBe('correct');

    // Moving without a drag in progress changes nothing, and a lost capture ends a drag.
    moveTo(450);
    expect(chunks()).toEqual(['私は', '毎朝', 'コーヒーを', '飲みます']);
    fireEvent.pointerDown(dragged, { pointerId: 1, button: 0 });
    expect(dragged.getAttribute('data-dragging')).toBe('true');
    fireEvent.lostPointerCapture(dragged, { pointerId: 1 });
    expect(dragged.getAttribute('data-dragging')).toBe('false');
  });

  it('moves a dragged chunk over a tile on another wrapped row without the middle check', async () => {
    renderExercise(reorder);
    await screen.findByRole('group', { name: 'Sentence pieces' });
    window.PointerEvent ??= class extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
      }
    } as unknown as typeof PointerEvent;
    Element.prototype.setPointerCapture = jest.fn();
    // Two rows of 100 x 40 tiles: 毎朝 コーヒーを on top, 飲みます 私は below.
    const at: Record<string, [number, number]> = {
      毎朝: [0, 0],
      コーヒーを: [100, 0],
      飲みます: [0, 40],
      私は: [100, 40],
    };
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const [left, top] = at[this.firstElementChild?.textContent ?? ''] ?? [0, 0];
      return { left, top, width: 100, height: 40 } as DOMRect;
    });
    let under = '毎朝';
    document.elementFromPoint = () => chunk(under);
    const dragged = chunk('私は');
    fireEvent.pointerDown(dragged, { pointerId: 1, button: 0 });

    // 毎朝 is on the row above: the pointer near its right edge (past the middle going back)
    // still moves it; on the same row that would not move.
    fireEvent.pointerMove(dragged, { pointerId: 1, clientX: 90, clientY: 10 });
    expect(chunks()).toEqual(['私は', '毎朝', 'コーヒーを', '飲みます']);

    // A tile on the dragged tile's own row still needs the middle check.
    under = '飲みます';
    at['私は'] = [100, 40];
    at['飲みます'] = [0, 40];
    fireEvent.pointerMove(dragged, { pointerId: 1, clientX: 30, clientY: 50 });
    expect(chunks()).toEqual(['私は', '毎朝', 'コーヒーを', '飲みます']);
  });

  it('ignores the tile just swapped with until the pointer is over another tile', async () => {
    renderExercise(reorder);
    await screen.findByRole('group', { name: 'Sentence pieces' });
    window.PointerEvent ??= class extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
      }
    } as unknown as typeof PointerEvent;
    Element.prototype.setPointerCapture = jest.fn();
    // One row of 100 px tiles, laid out by DOM position. Pointer positions below always lie
    // past the middle of the tile they name, so only the swapped guard can stop a move.
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      let left = 0;
      for (let el = this.previousElementSibling; el; el = el.previousElementSibling) left += 100;
      return { left, top: 0, width: 100, height: 40 } as DOMRect;
    });
    let under = '飲みます';
    document.elementFromPoint = () => chunk(under);
    const dragged = chunk('私は');
    const move = (clientX: number) =>
      fireEvent.pointerMove(dragged, { pointerId: 1, clientX, clientY: 10 });
    fireEvent.pointerDown(dragged, { pointerId: 1, button: 0 });

    // Start: 毎朝 コーヒーを 飲みます 私は. Over 飲みます (200 to 300), going back, left of its
    // middle: swap.
    move(230);
    expect(chunks()).toEqual(['毎朝', 'コーヒーを', '私は', '飲みます']);
    // 飲みます is now at 300 to 400 and still under the pointer; x 380 is past its middle going
    // forward, so without the guard it would swap straight back.
    move(380);
    move(380);
    expect(chunks()).toEqual(['毎朝', 'コーヒーを', '私は', '飲みます']);
    // Over another tile re-enables moves: コーヒーを swaps, then 飲みます may swap again.
    under = 'コーヒーを';
    move(110);
    expect(chunks()).toEqual(['毎朝', '私は', 'コーヒーを', '飲みます']);
    under = '飲みます';
    move(380);
    expect(chunks()).toEqual(['毎朝', 'コーヒーを', '飲みます', '私は']);
    // A new drag clears the guard: 飲みます (200 to 300) swaps again at once.
    fireEvent.pointerUp(dragged, { pointerId: 1 });
    fireEvent.pointerDown(dragged, { pointerId: 1, button: 0 });
    move(230);
    expect(chunks()).toEqual(['毎朝', 'コーヒーを', '私は', '飲みます']);
  });
});

const readingInContext: Exercise = {
  type: READING_IN_CONTEXT_TYPE,
  payload: {
    prompt: 'How is 学 read in 学校?',
    word: { text: '学校' },
    kanji: { text: '学' },
    options: [{ text: 'がく' }, { text: 'がっ' }, { text: 'まな' }],
    correct: 1,
  },
};

describe('EX-09 reading in context renderer', () => {
  it('marks the kanji in the word and picks a reading by click or key', async () => {
    const { onAnswer, grade } = renderExercise(readingInContext);
    const gakk = await screen.findByRole('button', { name: 'がっ' });
    const word = screen.getByText('学', { selector: 'mark' }).closest('p')!;
    expect(word.textContent).toBe('学校');
    expect(word.getAttribute('lang')).toBe('ja');
    fireEvent.click(screen.getByRole('button', { name: 'がく' }));
    expect(onAnswer).toHaveBeenLastCalledWith(0);
    expect(grade()).toBe('wrong');
    fireEvent.keyDown(window, { key: '4' });
    expect(onAnswer).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: '2' });
    expect(gakk.getAttribute('aria-pressed')).toBe('true');
    expect(grade()).toBe('correct');
    expect(getComputedStyle(gakk).minHeight).toBe('44px');
  });
});

const conjugate: Exercise = {
  type: CONJUGATE_TYPE,
  payload: {
    prompt: 'Te-form',
    word: '食べる',
    accept: [{ text: '食べて', tiles: [{ surface: '食べて', base: '食べる', reading: 'たべて' }] }],
  },
};

describe('EX-10 conjugate renderer', () => {
  it('types the form with romaji-to-kana input, kana or kanji accepted', async () => {
    const { onAnswer, grade, result } = renderExercise(conjugate);
    const input = (await screen.findByRole('textbox', {
      name: 'Te-form 食べる',
    })) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'tabete' } });
    expect(input.value).toBe('たべて');
    expect(onAnswer).toHaveBeenLastCalledWith('たべて');
    expect(grade()).toBe('correct');
    fireEvent.change(input, { target: { value: '食べて' } });
    expect(grade()).toBe('correct');
    fireEvent.change(input, { target: { value: 'tabeta' } });
    expect(result()).toEqual({ result: 'wrong', feedback: '食べて' });
    expect(getComputedStyle(input).minHeight).toBe('44px');
  });

  it('shows an unlearned word meaning under the word, named by the field; none otherwise (FR-249)', async () => {
    renderExercise({
      type: CONJUGATE_TYPE,
      payload: { ...(conjugate.payload as object), meaning: 'to eat' },
    });
    expect(await screen.findByText('to eat')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Te-form 食べる to eat' })).toBeTruthy();
    cleanup();
    renderExercise(conjugate);
    await screen.findByRole('textbox', { name: 'Te-form 食べる' });
    expect(screen.queryByText('to eat')).toBeNull();
  });
});

describe('EX-13 pick the part renderer (FR-266)', () => {
  const exercise: Exercise = {
    type: PICK_PART_TYPE,
    payload: {
      prompt: 'Which vowel is emphasized?',
      parts: [
        { text: 'м' },
        { text: 'о', pick: true },
        { text: 'л' },
        { text: 'о', pick: true },
        { text: 'к' },
        { text: 'о', pick: true },
      ],
      correct: [5],
      meaning: 'milk',
      answer: { text: 'молоко́', tiles: [] },
    },
  };

  it('makes only the marked parts buttons, each with its place, and grades the picked one', async () => {
    const { onAnswer, grade } = renderExercise(exercise);
    await screen.findByRole('group', { name: 'Which vowel is emphasized? молоко' });
    const vowels = screen.getAllByRole('button');
    expect(vowels.map((b) => b.textContent)).toEqual(['о, 1 of 3', 'о, 2 of 3', 'о, 3 of 3']);
    fireEvent.click(vowels[0]!);
    expect(onAnswer).toHaveBeenLastCalledWith(1);
    expect(grade()).toBe('wrong');
    fireEvent.click(vowels[2]!);
    expect(grade()).toBe('correct');
    expect(vowels.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
    expect(parseInt(getComputedStyle(vowels[0]!).minWidth)).toBeGreaterThanOrEqual(44);
    expect(parseInt(getComputedStyle(vowels[0]!).minHeight)).toBeGreaterThanOrEqual(44);
  });

  it('shows the marked word and the meaning once checked, and no mark before', async () => {
    const { check } = renderExercise(exercise);
    expect(await screen.findByText('milk')).toBeTruthy();
    expect(screen.queryByText('молоко́')).toBeNull();
    check();
    expect(await screen.findByText('молоко́')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

// FR-045, Product Spec section 8: listening exercises play their clip and hide the text until checked.
const audio = { text: '水', reading: 'みず', itemId: 7 };

describe('EX-07 listen and choose renderer', () => {
  it('plays the item, picks an option and shows what was said only once checked', async () => {
    const { onAnswer, grade, check } = renderExercise({
      type: LISTEN_CHOOSE_TYPE,
      payload: { ...(choice.payload as object), prompt: 'What does it mean?', audio },
    });
    expect(await screen.findByRole('button', { name: 'Play word' })).toBeTruthy();
    expect(screen.queryByText('水')).toBeNull();
    fireEvent.keyDown(window, { key: '2' });
    expect(onAnswer).toHaveBeenLastCalledWith(1);
    expect(grade()).toBe('correct');
    check();
    expect(screen.getByText('水').getAttribute('lang')).toBe('ja');
  });
});

describe('EX-08 dictation renderer', () => {
  it('types what was heard with romaji-to-kana input; the text shows once checked', async () => {
    const { onAnswer, grade, check } = renderExercise({
      type: DICTATION_TYPE,
      payload: {
        prompt: 'Type what you hear, in kana.',
        audio: { ...audio, itemId: undefined, sentenceId: 9 },
        accept: [{ text: 'みず', tiles: [{ surface: 'みず', base: '水', reading: 'みず' }] }],
      },
    });
    const input = (await screen.findByRole('textbox', {
      name: 'Type what you hear, in kana.',
    })) as HTMLInputElement;
    expect(screen.getByRole('button', { name: 'Play example slowly' })).toBeTruthy();
    expect(screen.queryByText('水')).toBeNull();
    fireEvent.change(input, { target: { value: 'mizu' } });
    expect(input.value).toBe('みず');
    expect(onAnswer).toHaveBeenLastCalledWith('みず');
    expect(grade()).toBe('correct');
    check();
    expect(screen.getByText('水')).toBeTruthy();
  });
});
