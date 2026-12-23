import type {
  ConjugatePayload,
  Exercise,
  PracticeMode,
  PracticeModeContext,
  TeachingCardFields,
} from '@manabi/core';
import { CONJUGATE_TYPE, drawWithoutRepeats, shuffle } from '@manabi/core';
import {
  conjugate,
  gerund,
  isInfinitive,
  isIrregular,
  isIrregularGerund,
  isIrregularParticiple,
  participle,
} from './conjugate';
import type { Person, Tense } from './conjugate';
import { ONLY_THIRD, wordOf } from './words';

// FR-249: conjugation practice. The learner picks tenses; each exercise is EX-10 (FR-043): a verb,
// a tense and a person, typed. Latin American Spanish: vosotros is explained in grammar pages and
// never asked for.

const DRILLED = ['yo', 'tú', 'él', 'nosotros', 'ellos'] as const satisfies readonly Person[];
type Drilled = (typeof DRILLED)[number];
const PERSON_LABELS: Record<Drilled, string> = {
  yo: 'yo',
  tú: 'tú',
  él: 'él, ella, usted',
  nosotros: 'nosotros',
  ellos: 'ellos, ellas, ustedes',
};
/** An order is given to someone: tú, usted, nosotros, ustedes. */
const ORDER_LABELS: Partial<Record<Drilled, string>> = {
  tú: 'tú',
  él: 'usted',
  nosotros: 'nosotros',
  ellos: 'ustedes',
};
const PRONOUNS: Record<Drilled, string> = {
  yo: 'me',
  tú: 'te',
  él: 'se',
  nosotros: 'nos',
  ellos: 'se',
};

interface Form {
  id: string;
  label: string;
  /** The grammar point that teaches it. */
  teaches: string;
  /** None for a form without persons. */
  tense?: Tense;
  whole?: (infinitive: string) => string;
}
const FORMS: readonly Form[] = [
  { id: 'present', label: 'Present', teaches: 'present-regular', tense: 'present' },
  { id: 'gerund', label: 'Gerund (-ando, -iendo)', teaches: 'present-progressive', whole: gerund },
  { id: 'preterite', label: 'Preterite', teaches: 'preterite-regular', tense: 'preterite' },
  { id: 'imperfect', label: 'Imperfect', teaches: 'imperfect', tense: 'imperfect' },
  { id: 'participle', label: 'Past participle', teaches: 'present-perfect', whole: participle },
  { id: 'imperative', label: 'Command', teaches: 'commands-tu', tense: 'imperative' },
  { id: 'future', label: 'Future', teaches: 'future', tense: 'future' },
  { id: 'conditional', label: 'Conditional', teaches: 'conditional', tense: 'conditional' },
  {
    id: 'subjunctive',
    label: 'Present subjunctive',
    teaches: 'present-subjunctive',
    tense: 'subjunctive',
  },
  {
    id: 'imperfect-subjunctive',
    label: 'Imperfect subjunctive',
    teaches: 'imperfect-subjunctive',
    tense: 'imperfectSubjunctive',
  },
];

interface Verb {
  written: string;
  /** Only when the learner has not learned the verb. */
  meaning?: string;
  itemId: number | null;
}
/** The formation tables' verbs, and those practised when the learner has too few of their own. */
const REGULAR = ['hablar', 'comer', 'vivir'];
const EXAMPLES: readonly Verb[] = (
  [
    ['hablar', 'to speak'],
    ['comer', 'to eat'],
    ['vivir', 'to live'],
    ['ser', 'to be'],
    ['estar', 'to be'],
    ['tener', 'to have'],
    ['ir', 'to go'],
    ['hacer', 'to do, to make'],
    ['poder', 'to be able to'],
    ['decir', 'to say'],
    ['pensar', 'to think'],
    ['pedir', 'to ask for'],
  ] as const
).map(([written, meaning]) => ({ written, meaning, itemId: null }));
/** Verbs in a session: the learner's own up to this many, topped up from the rest. */
const POOL = 8;
/** Nobody orders these: can!, like! */
const NO_ORDER = new Set(['poder', 'querer', 'deber', 'caber', 'parecer', 'faltar', 'nacer', 'necesitar', 'preferir', 'significar']); // prettier-ignore
/** Participles with two right forms. */
const ALSO_PARTICIPLE: Record<string, string> = {
  imprimir: 'imprimido',
  freír: 'freído',
  proveer: 'proveído',
};

const isReflexive = (verb: string) => verb.endsWith('se');
/** An order takes its pronoun at the end, with an accent to keep the stress: not asked for. */
const has = (form: Form, { written }: Verb) =>
  form.tense !== 'imperative' || !(isReflexive(written) || NO_ORDER.has(written));

/** The form as one writes it, with its pronoun: me levanto. */
function formOf(verb: string, form: Form, person: Drilled): string | null {
  if (!form.tense) {
    const said = form.whole!(verb);
    // levantándose, vistiéndose
    return isReflexive(verb)
      ? said.replace(/ando$/, 'ándose').replace(/([iy])endo$/, '$1éndose')
      : said;
  }
  const said = conjugate(verb, form.tense, person);
  return said && isReflexive(verb) ? `${PRONOUNS[person]} ${said}` : said;
}

/** Other right answers: the -se imperfect subjunctive, imprimido, levantando. */
function alternatives(verb: string, form: Form, said: string): string[] {
  if (form.id === 'imperfect-subjunctive') return [said.replace(/ra(s|mos|n|)$/, 'se$1')];
  if (form.id === 'participle') return ALSO_PARTICIPLE[verb] ? [ALSO_PARTICIPLE[verb]] : [];
  return form.whole && isReflexive(verb) ? [form.whole(verb)] : [];
}

const irregularIn = (verb: string, form: Form, person: Drilled) =>
  form.tense
    ? isIrregular(verb, form.tense, person)
    : (form.id === 'gerund' ? isIrregularGerund : isIrregularParticiple)(verb);

/** What changes from the infinitive: hablar, hablo → "-ar → -o". */
function change(from: string, to: string): string {
  let same = 0;
  while (same < from.length - 2 && from[same] === to[same]) same++;
  return `-${from.slice(same)} → -${to.slice(same)}`;
}
const classOf = (verb: string) => `-${verb.replace(/se$/, '').slice(-2).replace('í', 'i')} verb`;
const bare = (verb: string) => verb.replace(/se$/, '');

/** FR-090: the regular endings of a form, one row per class. */
function formCard(form: Form): TeachingCardFields {
  const persons = DRILLED.filter((p) => form.tense !== 'imperative' || ORDER_LABELS[p]);
  return {
    term: form.label,
    reading: null,
    meaning: form.tense
      ? persons.map((p) => (form.tense === 'imperative' ? ORDER_LABELS[p] : p)).join(', ')
      : null,
    spoken: '',
    formation: REGULAR.map((verb) => {
      const forms = form.tense ? persons.map((p) => formOf(verb, form, p)!) : [form.whole!(verb)];
      return {
        wordType: classOf(verb),
        form: change(verb, forms[0]!),
        example: `${verb}: ${forms.join(', ')}`,
      };
    }),
  };
}

function verbOf({ item, learned }: PracticeModeContext['items'][number]): Verb | undefined {
  const word = wordOf(item);
  const sense = word?.senses.find((s) => s.partsOfSpeech.includes('verb'));
  if (!word || !sense || !isInfinitive(word.written)) return undefined;
  if (ONLY_THIRD.has(bare(word.written))) return undefined;
  return {
    written: word.written,
    itemId: item.id,
    ...(!learned && { meaning: sense.meanings.slice(0, 3).join(', ') }),
  };
}

/** EX-10; a wrong answer shows the rule (FR-090). */
function exercise(verb: Verb, form: Form): Exercise {
  const persons = DRILLED.filter((p) => form.tense !== 'imperative' || ORDER_LABELS[p]);
  const person = persons[Math.floor(Math.random() * persons.length)]!;
  const to = formOf(verb.written, form, person)!;
  const label = form.tense === 'imperative' ? ORDER_LABELS[person]! : PERSON_LABELS[person];
  const irregular = irregularIn(verb.written, form, person);
  const plain = to.split(' ').at(-1)!;
  // The subject may be typed too: yo hablo.
  const subjects =
    form.tense && form.tense !== 'imperative'
      ? [...label.split(', '), ...(person === 'nosotros' ? ['nosotras'] : [])]
      : [];
  const answers = [to, ...alternatives(verb.written, form, to)];
  const payload: ConjugatePayload = {
    prompt: form.tense ? `${form.label}: ${label}` : form.label,
    word: verb.written,
    ...(verb.meaning && { meaning: verb.meaning }),
    rule: `${irregular ? 'irregular' : classOf(verb.written)}: ${change(bare(verb.written), plain)}`,
    accept: [...answers, ...subjects.flatMap((s) => answers.map((a) => `${s} ${a}`))].map(
      (text) => ({
        text,
        tiles: [{ surface: text, base: verb.written, reading: text, itemId: verb.itemId }],
      }),
    ),
  };
  return { type: CONJUGATE_TYPE, payload };
}

export const conjugationMode: PracticeMode = {
  id: 'conjugation',
  title: 'Conjugation',
  description: 'Pick tenses and conjugate verbs: hablo, comí, viviré and more.',
  recommendedFrom: { levelCode: 'A1', unit: 11 },
  options: FORMS.map(({ id, label, teaches }) => ({
    id,
    label,
    teachingItemKey: `es:grammar:${teaches}`,
    itemTypes: ['word'],
  })),
  generate: (count, context) => {
    const learnedForms = new Map(context?.options.map((o) => [o.id, o.learned]));
    const picked = FORMS.filter((f) => !context || learnedForms.has(f.id));
    const words = (context?.items ?? []).flatMap((c) => verbOf(c) ?? []);
    // Learned verbs first; too few, and unlearned ones then the examples fill in.
    const learned = shuffle(words.filter((v) => !v.meaning));
    const own = [...learned, ...words.filter((v) => v.meaning)];
    const seen = new Set(own.map((v) => v.written));
    const pool =
      learned.length >= POOL
        ? learned
        : [...own, ...shuffle(EXAMPLES).filter((v) => !seen.has(v.written))].slice(0, POOL);
    const forms = shuffle(picked);
    const exercises = drawWithoutRepeats(
      count,
      (i) => {
        const form = forms[i % forms.length]!;
        const fit = pool.filter((v) => has(form, v));
        const from = fit.length > 0 ? fit : EXAMPLES;
        return exercise(from[Math.floor(Math.random() * from.length)]!, form);
      },
      (e) => {
        const { prompt, word } = e.payload as ConjugatePayload;
        return `${prompt}|${word}`;
      },
    );
    return {
      exercises: shuffle(exercises),
      // FR-041: the table of each picked form the learner has not learned.
      cards: picked.filter((f) => !learnedForms.get(f.id)).map(formCard),
    };
  },
};
