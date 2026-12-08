import {
  CONJUGATE_TYPE,
  type ConjugatePayload,
  type Exercise,
  type PracticeMode,
  type PracticeModeContext,
  type TeachingCardFields,
} from '@manabi/core';
import {
  CONJUGATION_FORMS,
  conjugate,
  FORM_LABELS,
  formsFor,
  type ConjugationForm,
} from './conjugate';
import { effective, shuffled } from './generators';
import { wordDataSchema } from './itemSchemas';

// FR-249 (#289): conjugation practice, a Japanese practice mode. The learner picks forms; each
// exercise is EX-10 (FR-043), forward only (owner decision 2026-12-05): word + form, type it.

/** A word to conjugate; `meaning` only when the learner has not learned it. */
interface Verb {
  written: string;
  reading: string;
  pos: string;
  meaning?: string;
  itemId: number | null;
}

// shortcut: ja-en has no grammar points for these forms yet, so every form shows as not learned
// (unticked); keep these keys when the pack adds them, or update them to the pack's keys.
const TEACHING_KEYS: Record<ConjugationForm, string> = {
  masu: 'ja:grammar:masu',
  masen: 'ja:grammar:masen',
  mashita: 'ja:grammar:mashita',
  te: 'ja:grammar:te-form',
  ta: 'ja:grammar:ta-form',
  nai: 'ja:grammar:nai-form',
  nakatta: 'ja:grammar:nakatta',
};

/**
 * One word per verb and adjective class, irregulars included: the formation tables' examples, and
 * the words practised when the learner has too few of their own.
 */
const EXAMPLES: readonly Verb[] = (
  [
    ['食べる', 'たべる', 'v1', 'to eat'],
    ['買う', 'かう', 'v5u', 'to buy'],
    ['待つ', 'まつ', 'v5t', 'to wait'],
    ['帰る', 'かえる', 'v5r', 'to go home'],
    ['飲む', 'のむ', 'v5m', 'to drink'],
    ['遊ぶ', 'あそぶ', 'v5b', 'to play'],
    ['死ぬ', 'しぬ', 'v5n', 'to die'],
    ['書く', 'かく', 'v5k', 'to write'],
    ['泳ぐ', 'およぐ', 'v5g', 'to swim'],
    ['話す', 'はなす', 'v5s', 'to speak'],
    ['行く', 'いく', 'v5k-s', 'to go'],
    ['する', 'する', 'vs-i', 'to do'],
    ['来る', 'くる', 'vk', 'to come'],
    ['ある', 'ある', 'v5r-i', 'to be, to have'],
    ['高い', 'たかい', 'adj-i', 'expensive, tall'],
    ['いい', 'いい', 'adj-ix', 'good'],
    ['静か', 'しずか', 'adj-na', 'quiet'],
  ] as const
).map(([written, reading, pos, meaning]) => ({ written, reading, pos, meaning, itemId: null }));

/** Words in the session: the learner's own up to this many, topped up from the rest. */
const POOL = 8;

/** Irregular codes, each with the regular class it mostly follows (none: irregular in every form). */
const IRREGULAR = new Map<string, string | undefined>([
  ['vk', undefined],
  ['adj-ix', undefined],
  ['v5k-s', 'v5k'],
  ['v5u-s', 'v5u'],
  ['v5r-i', 'v5r'],
]);

/** The word class a rule names, as a learner knows it; irregular only where `form` breaks the rule. */
function classOf(v: Verb, form: ConjugationForm): string {
  const { pos } = v;
  if (IRREGULAR.has(pos)) {
    const regular = IRREGULAR.get(pos);
    if (!regular || conjugate(v.reading, pos, form) !== conjugate(v.reading, regular, form)) {
      return 'irregular';
    }
    return classOf({ ...v, pos: regular }, form);
  }
  if (pos === 'v1' || pos === 'v1-s') return 'る-verb';
  if (pos.startsWith('vs')) return 'する-verb';
  if (pos === 'adj-i') return 'い-adjective';
  if (pos === 'adj-na') return 'な-adjective';
  return 'う-verb';
}

/** The ending that changes, in kana: たべる, たべて → "る → て"; しずか, しずかで → "+ で". */
function change(from: string, to: string): string {
  let same = 0;
  while (same < from.length && from[same] === to[same]) same++;
  return same === from.length ? `+ ${to.slice(same)}` : `${from.slice(same)} → ${to.slice(same)}`;
}

/** Both spellings in `form`, or undefined when the word has no such form. */
function conjugated(v: Verb, form: ConjugationForm) {
  const [written, reading] = [v.written, v.reading].map((text) => conjugate(text, v.pos, form));
  return written && reading ? { written, reading } : undefined;
}

/** FR-090: a form's formation table, one row per rule the example words show. */
function formCard(form: ConjugationForm): TeachingCardFields {
  const rows = new Map<string, { wordType: string; form: string; example: string }>();
  for (const v of EXAMPLES) {
    const to = conjugated(v, form);
    if (!to) continue;
    const rule = change(v.reading, to.reading);
    // A rule an earlier word showed (行く's ない form is 書く's) is not repeated.
    if (rows.has(rule)) continue;
    const example = `${v.written} → ${to.written}${to.written === to.reading ? '' : ` (${to.reading})`}`;
    rows.set(rule, { wordType: classOf(v, form), form: rule, example });
  }
  return {
    term: FORM_LABELS[form],
    reading: null,
    meaning: null,
    spoken: '',
    formation: [...rows.values()],
  };
}

/** A learner's word item as a verb or adjective to conjugate, or undefined when it is neither. */
function verbOf({ item, learned }: PracticeModeContext['items'][number]): Verb | undefined {
  const word = item.type === 'word' ? wordDataSchema.safeParse(effective(item)).data : undefined;
  const sense = word?.senses.find((s) => s.partsOfSpeech.some((code) => formsFor(code).length));
  const pos = sense?.partsOfSpeech.find((code) => formsFor(code).length);
  if (!word || !sense || !pos) return undefined;
  const meaning = learned ? undefined : sense.meanings.slice(0, 3).join(', ');
  return { written: word.written, reading: word.reading, pos, meaning, itemId: item.id };
}

/** EX-10: `v` in `form`; a wrong answer shows the rule (FR-090), an unlearned word its meaning. */
function exercise(v: Verb, form: ConjugationForm): Exercise {
  const to = conjugated(v, form)!;
  const payload: ConjugatePayload = {
    prompt: FORM_LABELS[form],
    word: v.written,
    ...(v.meaning && { meaning: v.meaning }),
    rule: `${classOf(v, form)}: ${change(v.reading, to.reading)}`,
    accept: [...new Set([to.written, to.reading])].map((text) => ({
      text,
      tiles: [{ surface: text, base: v.written, reading: to.reading, itemId: v.itemId }],
    })),
  };
  return { type: CONJUGATE_TYPE, payload };
}

const isForm = (id: string): id is ConjugationForm =>
  (CONJUGATION_FORMS as readonly string[]).includes(id);
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;

/** FR-249 (#289): Japanese conjugation, a practice mode with a form picker. */
export const conjugationMode: PracticeMode = {
  id: 'conjugation',
  title: 'Conjugation',
  description: 'Pick forms and conjugate verbs and adjectives: ます, て, た, ない and more.',
  // shortcut: placed by judgment, as the pack has no verb unit yet; point it at the unit that
  // first teaches a verb form once the N5 path has one.
  recommendedFrom: { levelCode: 'N5', unit: 1 },
  options: CONJUGATION_FORMS.map((form) => ({
    id: form,
    label: FORM_LABELS[form],
    teachingItemKey: TEACHING_KEYS[form],
    itemTypes: ['word'],
  })),
  // shortcut: a session can repeat a word and form; dedupe if learners notice.
  generate: (count, context) => {
    const picked = (
      context?.options ?? CONJUGATION_FORMS.map((id) => ({ id, learned: false }))
    ).filter((o) => isForm(o.id));
    const forms = shuffled(picked.map((o) => o.id as ConjugationForm));
    const fits = (v: Verb) => forms.some((form) => conjugated(v, form));
    const words = (context?.items ?? []).flatMap((c) => verbOf(c) ?? []).filter(fits);
    // Learned words first; too few, and unlearned ones (server order: path first) then the
    // examples fill in, shown with their meaning.
    const learned = shuffled(words.filter((v) => !v.meaning));
    const own = [...learned, ...words.filter((v) => v.meaning)];
    // An example the learner already has (same spelling and reading) is not added twice.
    const key = (v: Verb) => `${v.written}|${v.reading}`;
    const seen = new Set(own.map(key));
    const pool =
      learned.length >= POOL
        ? learned
        : [...own, ...shuffled(EXAMPLES).filter((v) => !seen.has(key(v)))].slice(0, POOL);
    const exercises = Array.from({ length: count }, (_, i) => {
      const form = forms[i % forms.length]!;
      const fit = pool.filter((v) => conjugated(v, form));
      // An adjective-only pool has no ます form; the example verbs have every form.
      return exercise(
        pick(fit.length > 0 ? fit : EXAMPLES.filter((v) => conjugated(v, form))),
        form,
      );
    });
    return {
      exercises: shuffled(exercises),
      // FR-041: the formation table of each picked form the learner has not learned.
      cards: picked.filter((o) => !o.learned).map((o) => formCard(o.id as ConjugationForm)),
    };
  },
};
