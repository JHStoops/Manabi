import type {
  ConjugatePayload,
  Exercise,
  PracticeMode,
  PracticeModeContext,
  PracticeModeOption,
  TeachingCardFields,
} from '@manabi/core';
import { CONJUGATE_TYPE, drawWithoutRepeats, shuffle } from '@manabi/core';
import type { WordData } from './itemSchemas';
import { withoutStress } from './stress';
import { mainPart, shown, wordOf } from './words';

// FR-249: practice of cases and of conjugation. The learner picks forms; each exercise is EX-10
// (FR-043): a word and a form, typed. The dictionary gives each word's forms, so no rule makes
// them here, and an irregular word is as right as a regular one.

/** A form of a word: what is asked for, and its place in `WordData.forms`. */
interface Slot {
  ask: string;
  at: number;
  /** Said before the form, and accepted with it: я, буду. */
  subjects?: readonly string[];
}
interface Form extends Omit<PracticeModeOption, 'itemTypes' | 'teachingItemKey'> {
  teaches: string;
  part: 'noun' | 'verb' | 'adjective';
  /** Which words have it; all of the part of speech when absent. */
  fits?: (word: WordData) => boolean;
  slots: readonly Slot[];
  /** Whole formation rows for the card (FR-041): kind of word, ending, example. */
  table: readonly (readonly [string, string, string])[];
}

const noun = (
  id: string,
  label: string,
  teaches: string,
  at: number,
  table: Form['table'],
): Form => ({ id, label, teaches, part: 'noun', slots: [{ ask: label, at }], table });

const CASE_FORMS: readonly Form[] = [
  noun('plural', 'Nominative plural', 'plural-nouns', 6, [
    ['-, -а', '-ы', 'стол: столы́; ко́мната: ко́мнаты'],
    ['after г к х ж ч ш щ', '-и', 'кни́га: кни́ги'],
    ['-ь, -й, -я', '-и', 'тетра́дь: тетра́ди'],
    ['-о, -е', '-а, -я', 'окно́: о́кна; мо́ре: моря́'],
  ]),
  noun('prepositional', 'Prepositional singular', 'prepositional-singular', 5, [
    ['most words', '-е', 'стол: о столе́; кни́га: о кни́ге'],
    ['-ь (feminine), -ия, -ие, -ий', '-и', 'Росси́я: о Росси́и'],
  ]),
  noun('accusative', 'Accusative singular', 'accusative-singular', 3, [
    ['-а, -я', '-у, -ю', 'кни́га: кни́гу; неде́ля: неде́лю'],
    ['people and animals', '-а, -я', 'брат: бра́та'],
    ['the rest', 'no change', 'дом: дом; окно́: окно́'],
  ]),
  noun('genitive', 'Genitive singular', 'genitive-singular', 1, [
    ['-, -о', '-а', 'стол: стола́; окно́: окна́'],
    ['-ь (masculine), -й, -е', '-я', 'день: дня; мо́ре: мо́ря'],
    ['-а, -я, -ь (feminine)', '-ы, -и', 'ко́мната: ко́мнаты; неде́ля: неде́ли'],
  ]),
  noun('dative', 'Dative singular', 'dative-singular', 2, [
    ['-, -о', '-у', 'брат: бра́ту; окно́: окну́'],
    ['-ь (masculine), -й, -е', '-ю', 'учи́тель: учи́телю'],
    ['-а, -я', '-е', 'сестра́: сестре́'],
  ]),
  noun('instrumental', 'Instrumental singular', 'instrumental-singular', 4, [
    ['-, -о', '-ом', 'брат: бра́том; окно́: окно́м'],
    ['-ь (masculine), -й, -е', '-ем, -ём', 'учи́тель: учи́телем; день: днём'],
    ['-а, -я', '-ой, -ей', 'сестра́: сестро́й; неде́ля: неде́лей'],
    ['-ь (feminine)', '-ью', 'ночь: но́чью'],
  ]),
  noun('genitive-plural', 'Genitive plural', 'genitive-plural', 7, [
    ['-', '-ов', 'стол: столо́в'],
    ['-ь, -ж, -ч, -ш, -щ', '-ей', 'день: дней; врач: враче́й'],
    ['-а, -о', 'no ending', 'кни́га: книг; окно́: о́кон'],
  ]),
  {
    id: 'other-plurals',
    label: 'Dative, instrumental and prepositional plural',
    teaches: 'plural-cases',
    part: 'noun',
    slots: [
      { ask: 'Dative plural', at: 8 },
      { ask: 'Instrumental plural', at: 10 },
      { ask: 'Prepositional plural', at: 11 },
    ],
    table: [
      ['dative', '-ам, -ям', 'стол: стола́м; неде́ля: неде́лям'],
      ['instrumental', '-ами, -ями', 'стол: стола́ми; неде́ля: неде́лями'],
      ['prepositional', '-ах, -ях', 'стол: о стола́х; неде́ля: о неде́лях'],
    ],
  },
  {
    id: 'adjectives',
    label: 'Adjectives: feminine, neuter and plural',
    teaches: 'adjective-agreement',
    part: 'adjective',
    slots: [
      { ask: 'Feminine', at: 1 },
      { ask: 'Neuter', at: 2 },
      { ask: 'Plural', at: 3 },
    ],
    table: [
      ['feminine', '-ая, -яя', 'но́вый: но́вая; си́ний: си́няя'],
      ['neuter', '-ое, -ее', 'но́вый: но́вое; хоро́ший: хоро́шее'],
      ['plural', '-ые, -ие', 'но́вый: но́вые; ру́сский: ру́сские'],
    ],
  },
];

const PERSONS: readonly (readonly string[])[] = [['я'], ['ты'], ['он', 'она', 'оно'], ['мы'], ['вы'], ['они']]; // prettier-ignore
const persons: readonly Slot[] = PERSONS.map((subjects, at) => ({
  ask: subjects.join(', '),
  at,
  subjects,
}));
const imperfective = ({ aspect }: WordData) => aspect !== 'perfective';
/** Nobody orders these: can!, want! */
const NO_ORDER = new Set(['мочь', 'смочь', 'хотеть', 'захотеть', 'видеть', 'слышать', 'знать', 'весить', 'стоить', 'значить']); // prettier-ignore

const VERB_FORMS: readonly Form[] = [
  {
    id: 'present',
    label: 'Present',
    teaches: 'present-tense',
    part: 'verb',
    fits: imperfective,
    slots: persons,
    table: [
      ['-ать, -ять, -еть', '-ю, -ешь', 'чита́ть: я чита́ю, ты чита́ешь, они́ чита́ют'],
      ['-ить', '-ю, -ишь', 'говори́ть: я говорю́, ты говори́шь, они́ говоря́т'],
    ],
  },
  {
    id: 'past',
    label: 'Past',
    teaches: 'past-tense',
    part: 'verb',
    slots: [
      { ask: 'он', at: 6, subjects: ['он'] },
      { ask: 'она', at: 7, subjects: ['она'] },
      { ask: 'оно', at: 8, subjects: ['оно'] },
      { ask: 'они', at: 9, subjects: ['они', 'мы', 'вы'] },
    ],
    table: [
      ['он', '-л', 'чита́ть: он чита́л'],
      ['она́', '-ла', 'она́ чита́ла'],
      ['оно́', '-ло', 'оно́ чита́ло'],
      ['они́', '-ли', 'они́ чита́ли'],
    ],
  },
  {
    id: 'future',
    label: 'Future of a perfective verb',
    teaches: 'future-perfective',
    part: 'verb',
    fits: (word) => !imperfective(word),
    slots: persons,
    table: [
      ['-ать, -ять, -еть', '-ю, -ешь', 'прочита́ть: я прочита́ю, ты прочита́ешь'],
      ['-ить', '-ю, -ишь', 'позвони́ть: я позвоню́, ты позвони́шь'],
    ],
  },
  {
    id: 'imperative',
    label: 'Command',
    teaches: 'imperative',
    part: 'verb',
    fits: ({ written }) => !NO_ORDER.has(written),
    slots: [
      { ask: 'ты', at: 10 },
      { ask: 'вы', at: 11 },
    ],
    table: [
      ['after a vowel', '-й, -йте', 'чита́ть: чита́й, чита́йте'],
      ['after a consonant', '-и, -ите', 'говори́ть: говори́, говори́те'],
    ],
  },
];

interface Word {
  data: WordData;
  /** Only when the learner has not learned the word. */
  meaning?: string;
  itemId: number | null;
}

/** Practised when the learner has too few words of their own; forms as the dictionary gives them. */
const example = (
  tag: Form['part'],
  stressed: string,
  meaning: string,
  forms: string,
  more: Partial<WordData> = {},
): Word => ({
  data: {
    written: withoutStress(stressed),
    stressed,
    forms: forms.split(' ').map((form) => (form === '-' ? '' : form)),
    senses: [{ partsOfSpeech: [tag], meanings: [meaning] }],
    ...more,
  },
  meaning,
  itemId: null,
});
const EXAMPLES: readonly Word[] = [
  example('noun', 'стол', 'table', 'стол стола́ столу́ стол столо́м столе́ столы́ столо́в стола́м столы́ стола́ми стола́х'), // prettier-ignore
  example('noun', 'кни́га', 'book', 'кни́га кни́ги кни́ге кни́гу кни́гой кни́ге кни́ги книг кни́гам кни́ги кни́гами кни́гах'), // prettier-ignore
  example('noun', 'окно́', 'window', 'окно́ окна́ окну́ окно́ окно́м окне́ о́кна о́кон о́кнам о́кна о́кнами о́кнах'), // prettier-ignore
  example('noun', 'неде́ля', 'week', 'неде́ля неде́ли неде́ле неде́лю неде́лей неде́ле неде́ли неде́ль неде́лям неде́ли неде́лями неде́лях'), // prettier-ignore
  example('adjective', 'но́вый', 'new', 'но́вый но́вая но́вое но́вые'),
  example('adjective', 'хоро́ший', 'good', 'хоро́ший хоро́шая хоро́шее хоро́шие'),
  example('adjective', 'ру́сский', 'Russian', 'ру́сский ру́сская ру́сское ру́сские'),
  example('verb', 'чита́ть', 'to read', 'чита́ю чита́ешь чита́ет чита́ем чита́ете чита́ют чита́л чита́ла чита́ло чита́ли чита́й чита́йте', { aspect: 'imperfective' }), // prettier-ignore
  example('verb', 'говори́ть', 'to speak', 'говорю́ говори́шь говори́т говори́м говори́те говоря́т говори́л говори́ла говори́ло говори́ли говори́ говори́те', { aspect: 'imperfective' }), // prettier-ignore
  example('verb', 'прочита́ть', 'to read (to the end)', 'прочита́ю прочита́ешь прочита́ет прочита́ем прочита́ете прочита́ют прочита́л прочита́ла прочита́ло прочита́ли прочита́й прочита́йте', { aspect: 'perfective' }), // prettier-ignore
  example('verb', 'позвони́ть', 'to call', 'позвоню́ позвони́шь позвони́т позвони́м позвони́те позвоня́т позвони́л позвони́ла позвони́ло позвони́ли позвони́ позвони́те', { aspect: 'perfective' }), // prettier-ignore
];
/** Words in a session: the learner's own up to this many, topped up from the rest. */
const POOL = 8;

function practised({ item, learned }: PracticeModeContext['items'][number]): Word[] {
  const data = wordOf(item);
  if (!data?.forms || data.indeclinable) return [];
  const meaning = data.senses[0]!.meanings.slice(0, 3).join(', ');
  return [{ data, itemId: item.id, ...(!learned && { meaning }) }];
}

/** The form's slots that the word has: очки́ has no singular. */
const slotsOf = (form: Form, { data }: Word): readonly Slot[] =>
  mainPart(data) === form.part && (form.fits?.(data) ?? true)
    ? form.slots.filter(({ at }) => data.forms?.[at])
    : [];

/** What changes: кни́га, кни́ги gives "-а → -и". */
function change(from: string, to: string): string {
  const [a, b] = [withoutStress(from), withoutStress(to)];
  let same = 0;
  while (same < a.length - 1 && a[same] === b[same]) same++;
  return a === b ? 'no change' : `-${a.slice(same)} → -${b.slice(same)}`;
}

function exercise({ data, meaning, itemId }: Word, form: Form, slot: Slot): Exercise {
  const to = data.forms![slot.at]!;
  const accept = [to, ...(slot.subjects ?? []).map((subject) => `${subject} ${to}`)];
  const payload: ConjugatePayload = {
    prompt: form.part === 'verb' ? `${form.label}: ${slot.ask}` : slot.ask,
    word: shown(data),
    ...(meaning && { meaning }),
    rule: change(data.written, to),
    accept: accept.map((text) => ({
      text,
      tiles: [{ surface: text, base: data.written, reading: text, itemId }],
    })),
  };
  return { type: CONJUGATE_TYPE, payload };
}

const formCard = ({ label, table }: Form): TeachingCardFields => ({
  term: label,
  reading: null,
  meaning: null,
  spoken: '',
  formation: table.map(([wordType, form, more]) => ({ wordType, form, example: more })),
});

const mode = (
  forms: readonly Form[],
  about: Pick<PracticeMode, 'id' | 'title' | 'description' | 'recommendedFrom'>,
): PracticeMode => ({
  ...about,
  options: forms.map(({ id, label, teaches }) => ({
    id,
    label,
    teachingItemKey: `ru:grammar:${teaches}`,
    itemTypes: ['word'],
  })),
  generate: (count, context) => {
    const learnedForms = new Map(context?.options.map((o) => [o.id, o.learned]));
    const picked = forms.filter((f) => !context || learnedForms.has(f.id));
    const words = (context?.items ?? []).flatMap(practised);
    const drawOrder = shuffle(picked);
    /** Learned words first; too few, and unlearned ones then the examples fill in. */
    const pools = new Map(
      picked.map((form) => {
        const own = words.filter((w) => slotsOf(form, w).length > 0);
        const learned = shuffle(own.filter((w) => !w.meaning));
        const seen = new Set(own.map((w) => w.data.written));
        const more = EXAMPLES.filter(
          (w) => slotsOf(form, w).length > 0 && !seen.has(w.data.written),
        );
        const rest = [...own.filter((w) => w.meaning), ...shuffle(more)];
        return [form.id, learned.length >= POOL ? learned : [...learned, ...rest].slice(0, POOL)];
      }),
    );
    const any = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;
    const exercises = drawWithoutRepeats(
      count,
      (i) => {
        const form = drawOrder[i % drawOrder.length]!;
        const word = any(pools.get(form.id)!);
        return exercise(word, form, any(slotsOf(form, word)));
      },
      ({ payload }) => {
        const { prompt, word } = payload as ConjugatePayload;
        return `${prompt}|${word}`;
      },
    );
    return {
      exercises: shuffle(exercises),
      // FR-041: the table of each picked form the learner has not learned.
      cards: picked.filter((f) => !learnedForms.get(f.id)).map(formCard),
    };
  },
});

export const casesMode = mode(CASE_FORMS, {
  id: 'cases',
  title: 'Cases',
  description: 'Pick cases and put words into them: кни́га, кни́гу, книг and more.',
  recommendedFrom: { levelCode: 'A1', unit: 8 },
});
export const conjugationMode = mode(VERB_FORMS, {
  id: 'conjugation',
  title: 'Conjugation',
  description: 'Pick tenses and conjugate verbs: чита́ю, чита́л, прочита́ю and more.',
  recommendedFrom: { levelCode: 'A1', unit: 6 },
});
