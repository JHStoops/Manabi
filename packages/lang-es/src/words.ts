import type { Item, TeachingCardFields, TeachingCardItem, WordCard } from '@manabi/core';
import { effectiveData, wordExercises } from '@manabi/core';
import { withoutAccents } from './answer';
import { conjugate, isInfinitive } from './conjugate';
import type { WordData } from './itemSchemas';
import { grammarDataSchema, wordDataSchema } from './itemSchemas';

export const wordOf = (item: Pick<Item, 'type' | 'data' | 'overrides'>): WordData | undefined =>
  item.type === 'word' ? wordDataSchema.safeParse(effectiveData(item)).data : undefined;

/** Verbs said of things and events, in the él form: llueve, cuesta, me duele. */
export const ONLY_THIRD: ReadonlySet<string> = new Set(['acontecer', 'amanecer', 'anochecer', 'apetecer', 'atañer', 'atardecer', 'concernir', 'costar', 'doler', 'encantar', 'granizar', 'gustar', 'haber', 'llover', 'lloviznar', 'nevar', 'ocurrir', 'soler', 'suceder', 'tronar']); // prettier-ignore

const VOWEL_GROUPS = /[aeiouáéíóúü]+/g;
/**
 * A feminine noun that starts with a stressed a takes el in the singular: el agua, el área, el
 * hambre. One syllable or two with a plain ending have the stress on the first.
 */
export const takesEl = (noun: string): boolean =>
  !['a', 'hache', 'alfa', 'aorta'].includes(noun) &&
  (/^h?á/.test(noun) ||
    (/^h?a/.test(noun) &&
      !/[áéíóú]/.test(noun) &&
      /[aeiouns]$/.test(noun) &&
      (noun.match(VOWEL_GROUPS) ?? []).length <= 2));

/** The articles a noun is taught with: ["la"], or ["el", "la"] for el/la estudiante. */
export function articles({ written, gender, pluralOnly }: WordData): string[] {
  const [m, f] = pluralOnly ? ['los', 'las'] : ['el', takesEl(written) ? 'el' : 'la'];
  if (gender === 'mf') return [m!, pluralOnly ? 'las' : 'la'];
  return gender === 'm' ? [m!] : gender === 'f' ? [f!] : [];
}

/** A word that is mostly something else shows none: mañana, tomorrow; also la mañana, morning. */
const shownArticles = (word: WordData) => {
  const [main] = word.senses[0]!.partsOfSpeech;
  return main === undefined || main === 'noun' ? articles(word) : [];
};

/** The word with its article, as cards and options show it: la casa, el/la estudiante, hablar. */
const termOf = (word: WordData) =>
  [shownArticles(word).join('/'), word.written].filter(Boolean).join(' ');
/** The word as its clip says it. */
const spokenOf = (word: WordData) => {
  const said = shownArticles(word).map((article) => `${article} ${word.written}`);
  return said.length > 0 ? said.join(', ') : word.written;
};

const regularPlural = (noun: string) => noun + (/[aeiouáéó]$/.test(noun) ? 's' : 'es');

/**
 * What a learner cannot guess from the word itself, shown under it: a feminine agua says so, luz
 * shows las luces, rojo shows roja, and tener shows tengo.
 */
function extraForms(word: WordData): string | null {
  const { written, gender, feminine, plural } = word;
  const main = word.senses[0]!.partsOfSpeech[0];
  const forms: string[] = [];
  if (main === 'verb' && isInfinitive(written)) {
    const reflexive = written.endsWith('se');
    const bare = written.replace(/se$/, '');
    const stem = bare.slice(0, -2);
    if (ONLY_THIRD.has(bare)) {
      const said = conjugate(written, 'present', 'él')!;
      if (said !== stem + (bare.endsWith('ar') ? 'a' : 'e')) forms.push(said);
    } else {
      const yo = conjugate(written, 'present', 'yo')!;
      if (yo !== `${stem}o`) forms.push(`yo ${reflexive ? 'me ' : ''}${yo}`);
    }
  }
  const noun = shownArticles(word).length > 0;
  if (noun && gender === 'f' && articles(word)[0] === 'el')
    forms.push(`las ${plural ?? `${written}s`}`);
  else if (noun && plural && plural !== regularPlural(written)) {
    forms.push(`${gender === 'f' ? 'las' : 'los'} ${plural}`);
  }
  if (feminine) forms.push(noun ? `la ${feminine}` : feminine);
  return forms.join(', ') || null;
}

const CARD_MEANINGS = 5;

/** The first few meanings, senses apart: a common word has 20, which the word page shows. */
function firstMeanings(senses: WordData['senses']): string {
  let left = CARD_MEANINGS;
  const take = (count: number) => {
    const taken = Math.min(count, left);
    left -= taken;
    return taken;
  };
  // Some of each sense first, so that a long first one does not hide the next.
  const counts = senses.map((s, i) => take(Math.min(s.meanings.length, i === 0 ? 3 : 2)));
  return senses
    .map((s, i) => s.meanings.slice(0, counts[i]! + take(s.meanings.length - counts[i]!)))
    .filter((shown) => shown.length > 0)
    .map((shown) => shown.join(', '))
    .join('; ');
}

/** FR-041: what a teaching card shows for a word or a grammar point. */
export function teachingCard(item: TeachingCardItem): TeachingCardFields {
  const word = wordOf(item);
  if (word) {
    return {
      term: termOf(word),
      reading: extraForms(word),
      meaning: firstMeanings(word.senses),
      spoken: spokenOf(word),
      senses: word.senses,
    };
  }
  const grammar =
    item.type === 'grammar' ? grammarDataSchema.safeParse(effectiveData(item)).data : undefined;
  if (grammar) {
    return {
      term: grammar.pattern,
      reading: null,
      meaning: grammar.meaning ?? null,
      spoken: '',
      formation: grammar.formation,
    };
  }
  // Invalid data shows only the item key.
  return { term: item.key, reading: null, meaning: null, spoken: item.key };
}

/** FR-130, FR-136: what a word's clip says: la casa. */
export function itemReading(item: Pick<Item, 'type' | 'data' | 'overrides'>): string | null {
  const word = wordOf(item);
  return word ? spokenOf(word) : null;
}

export function wordCard(item: Item): WordCard | undefined {
  const word = wordOf(item);
  if (!word) return undefined;
  const { term, reading, meaning, spoken } = teachingCard(item);
  const withArticles = (written: string) => [
    ...articles(word).map((article) => `${article} ${written}`),
    written,
  ];
  const [first, ...rest] = [word.written, ...(word.spellings ?? [])].flatMap(withArticles);
  // The plain word first where it is shown so; the taught and spoken text of el/la estudiante too.
  const typed = new Set(
    shownArticles(word).length > 0 ? [first!, ...rest] : [term, first!, ...rest],
  );
  return {
    item,
    term,
    typed: [...typed, term, spoken].filter((text, i, all) => all.indexOf(text) === i),
    alsoTyped: word.feminine ? [`la ${word.feminine}`, word.feminine] : [],
    base: word.written,
    kind: word.senses[0]!.partsOfSpeech[0] ?? '',
    glosses: word.senses.flatMap((s) => s.meanings),
    alsoGlosses: word.alsoAccepted?.meaning ?? [],
    promptWord: { text: term, reading, meaning, spoken, itemId: item.id },
  };
}

/** Words that sound the same in Latin America: casa and caza, tubo and tuvo, hola and ola. */
export const soundKey = (text: string): string =>
  withoutAccents(text.toLowerCase().replace(/ñ/g, 'N'))
    .replace(/ch/g, 'C')
    .replace(/h/g, '')
    .replace(/v/g, 'b')
    .replace(/ll/g, 'y')
    .replace(/z|c(?=[ei])/g, 's')
    .replace(/qu(?=[ei])/g, 'c')
    .replace(/g(?=[ei])/g, 'j');

export const { generators: wordGenerators, answerClip } = wordExercises({
  card: wordCard,
  soundKey,
});
