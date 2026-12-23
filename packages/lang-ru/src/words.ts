import type { Item, TeachingCardFields, TeachingCardItem, WordCard } from '@manabi/core';
import { effectiveData, wordExercises } from '@manabi/core';
import type { WordData } from './itemSchemas';
import { grammarDataSchema, wordDataSchema } from './itemSchemas';
import { ACUTE, withoutStress } from './stress';

export const wordOf = (item: Pick<Item, 'type' | 'data' | 'overrides'>): WordData | undefined =>
  item.type === 'word' ? wordDataSchema.safeParse(effectiveData(item)).data : undefined;

export const mainPart = (word: WordData) => word.senses[0]!.partsOfSpeech[0];
/** The word with its stress, as every page shows it. */
export const shown = (word: WordData) => word.stressed ?? word.written;

const GENDERS = { m: 'masculine', f: 'feminine', n: 'neuter', mf: 'masculine or feminine' };
/** The gender an ending shows: -а and -я feminine, -о and -е neuter; -ь shows none. */
const usualGender = (noun: string) =>
  /[ая]$/.test(noun) ? 'f' : /[оеё]$/.test(noun) ? 'n' : /[ьиыуюэ]$/.test(noun) ? null : 'm';

/** The plural by the rules, without stress: книга, книги. */
const regularPlural = (noun: string) => {
  if (/о$/.test(noun)) return noun.replace(/о$/, 'а');
  if (/е$/.test(noun)) return noun.replace(/е$/, /[жшчщц]е$/.test(noun) ? 'а' : 'я');
  const stem = noun.replace(/[аяьй]$/, '');
  return stem + (/[яьй]$/.test(noun) || /[гкхжшчщ]$/.test(stem) ? 'и' : 'ы');
};
const stressAt = (form: string) =>
  form.includes('ё') && !form.includes(ACUTE) ? form.indexOf('ё') : form.indexOf(ACUTE);

/**
 * What a learner cannot guess from the word: a verb's aspect, partner and first two persons; a
 * noun's gender where the ending does not show it, and an irregular plural or a moving stress.
 */
function extraForms(word: WordData): string | null {
  const { written, gender, aspect, partners = [], forms = [] } = word;
  const facts: (string | false | undefined)[] = [];
  const main = mainPart(word);
  if (main === 'verb') {
    facts.push(aspect === 'both' ? 'imperfective and perfective' : aspect);
    const other = aspect === 'perfective' ? 'imperfective' : 'perfective';
    facts.push(partners.length > 0 && `${other}: ${partners.join(', ')}`);
    const persons = [forms[0] && `я ${forms[0]}`, forms[1] && `ты ${forms[1]}`].filter(Boolean);
    // Rain has no “I”: идёт дождь, хватает.
    facts.push(persons.join(', ') || (forms[2] && `он ${forms[2]}`));
  }
  if (main === 'noun') {
    if (gender && !word.pluralOnly && gender !== usualGender(written)) facts.push(GENDERS[gender]);
    facts.push(word.pluralOnly && 'plural only', word.indeclinable && 'never changes');
    const plural = forms[6];
    const moved = plural && stressAt(plural) !== stressAt(shown(word)) && forms[0];
    if (plural && !word.indeclinable && !word.pluralOnly) {
      const irregular = withoutStress(plural) !== regularPlural(written);
      facts.push((irregular || moved) && `plural: ${plural}`);
    }
  }
  if (main === 'adjective') {
    const more = forms[8];
    facts.push(more && !/ее$/.test(withoutStress(more)) && `comparative: ${more}`);
  }
  return facts.filter(Boolean).join('; ') || null;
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
    .filter((some) => some.length > 0)
    .map((some) => some.join(', '))
    .join('; ');
}

/** FR-041: what a teaching card shows for a word or a grammar point. */
export function teachingCard(item: TeachingCardItem): TeachingCardFields {
  const word = wordOf(item);
  if (word) {
    return {
      term: shown(word),
      reading: extraForms(word),
      meaning: firstMeanings(word.senses),
      // A device voice may stumble over the marks.
      spoken: word.written,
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

/** FR-130, FR-136: what a word's clip says, with its stress: за́мок is not замо́к. */
export function itemReading(item: Pick<Item, 'type' | 'data' | 'overrides'>): string | null {
  const word = wordOf(item);
  return word ? shown(word) : null;
}

export function wordCard(item: Item): WordCard | undefined {
  const word = wordOf(item);
  if (!word) return undefined;
  const { term, reading, meaning, spoken } = teachingCard(item);
  return {
    item,
    term,
    typed: [term, ...(word.spellings ?? [])],
    // Both verbs of a pair are “to receive”: the other one is right too when the meaning is asked.
    alsoTyped: word.partners ?? [],
    base: word.written,
    kind: mainPart(word) ?? '',
    glosses: word.senses.flatMap((s) => s.meanings),
    alsoGlosses: word.alsoAccepted?.meaning ?? [],
    promptWord: { text: term, reading, meaning, spoken, itemId: item.id },
  };
}

const VOICELESS: Record<string, string> = { б: 'п', в: 'ф', г: 'к', д: 'т', ж: 'ш', з: 'с' };

/** Words that sound the same: код and кот, луг and лук, учиться and учится. */
export const soundKey = (text: string): string =>
  withoutStress(text)
    .toLowerCase()
    .replace(/ться$|тся$/, 'ца')
    .replace(/[бвгджз](?=ь?$)/, (c) => VOICELESS[c]!)
    // Without stress о is said а, and е is said и: компа́ния, кампа́ния.
    .replace(/^(?=.*[аеёиоуыэюя].*[аеёиоуыэюя])(.*)$/, (all) =>
      text.includes(ACUTE) ? reduced(text, all) : all,
    );
/** `key` with the vowels that carry no stress in `text` as they sound. */
function reduced(text: string, key: string): string {
  const at = text.normalize('NFC').toLowerCase().indexOf(ACUTE) - 1;
  return [...key]
    .map((c, i) => (i === at ? c : c === 'о' ? 'а' : /[еяэ]/.test(c) ? 'и' : c))
    .join('');
}

export const { generators: wordGenerators, answerClip } = wordExercises({
  card: wordCard,
  soundKey,
  written: withoutStress,
});
