import type {
  ChoicePayload,
  Exercise,
  PracticeMode,
  StrokeTracePayload,
  TeachingCardFields,
} from '@manabi/core';
import { CHOICE_TYPE, drawWithoutRepeats, shuffle, STROKE_TRACE_TYPE } from '@manabi/core';
import { withoutStress } from './stress';

// #564: the Cyrillic alphabet, for learners who start from nothing.

interface Letter {
  letter: string;
  /** Its sound, by an English word. */
  sound: string;
  /** A word with it, its meaning, and how it sounds in Latin letters. */
  word: string;
  meaning: string;
  said: string;
}
const letters = (rows: string): Letter[] =>
  rows
    .trim()
    .split('\n')
    .map((row) => {
      const [letter, sound, word, meaning, said] = row.split('|').map((cell) => cell.trim());
      return { letter: letter!, sound: sound!, word: word!, meaning: meaning!, said: said! };
    });

/** The letters in the order they are easiest to learn. */
export const GROUPS: readonly { title: string; about: string; letters: readonly Letter[] }[] = [
  {
    title: 'А К М О Т',
    about: 'Letters that look and sound as in English',
    letters: letters(`
      А а | a in father | ма́ма | mom | mama
      К к | k in skate | как | how | kak
      М м | m in map | ма́ма | mom | mama
      О о | o in more, with stress | кот | cat | kot
      Т т | t in stop | там | there | tam`),
  },
  {
    title: 'В Е Н Р С У Х',
    about: 'Letters that look English but sound different',
    letters: letters(`
      В в | v in van | вода́ | water | vada
      Е е | ye in yes | нет | no | nyet
      Н н | n in net | нос | nose | nos
      Р р | a rolled r | рука́ | hand | ruka
      С с | s in sun | сок | juice | sok
      У у | oo in moon | у́тро | morning | ootra
      Х х | ch in Scottish loch | хлеб | bread | khlyep`),
  },
  {
    title: 'Б Г Д З И Й Л П Ф Э',
    about: 'New shapes for sounds you know',
    letters: letters(`
      Б б | b in bat | брат | brother | brat
      Г г | g in go | год | year | got
      Д д | d in dog | дом | house | dom
      З з | z in zoo | зима́ | winter | zeema
      И и | ee in see | и́мя | name | eemya
      Й й | y in boy | мой | my | moy
      Л л | l in full | ла́мпа | lamp | lampa
      П п | p in spot | па́па | dad | papa
      Ф ф | f in fun | фильм | film | feelm
      Э э | e in met | э́то | this | eta`),
  },
  {
    title: 'Ё Ж Ц Ч Ш Щ Ы Ю Я Ъ Ь',
    about: 'The last letters, and the two signs that have no sound',
    letters: letters(`
      Ё ё | yo in yonder | ёлка | fir tree | yolka
      Ж ж | s in pleasure | жена́ | wife | zhina
      Ц ц | ts in cats | центр | center | tsentr
      Ч ч | ch in cheap | чай | tea | chay
      Ш ш | sh in shop | шко́ла | school | shkola
      Щ щ | a long, soft sh | борщ | borscht | borshsh
      Ы ы | i in bill, further back | сыр | cheese | sir
      Ю ю | yu in Yukon | юг | south | yuk
      Я я | ya in yard | я | I | ya
      Ъ ъ | no sound: a y follows | объе́кт | object | abyekt
      Ь ь | no sound: softens the letter before | день | day | dyen`),
  },
];
const ALL = GROUPS.flatMap((group) => group.letters);

const groupCard = ({ title, about, letters: group }: (typeof GROUPS)[number]) =>
  ({
    term: title,
    reading: null,
    meaning: about,
    spoken: '',
    formation: group.map(({ letter, sound, word, meaning }) => ({
      wordType: letter,
      form: sound,
      example: `${word}: ${meaning}`,
    })),
  }) satisfies TeachingCardFields;

/** `target` among 3 others whose `text` differs, in any order. */
function choice(prompt: string, target: Letter, text: (letter: Letter) => string): Exercise {
  const others = shuffle(ALL)
    .filter(
      (l, i, all) => text(l) !== text(target) && all.findIndex((m) => text(m) === text(l)) === i,
    )
    .slice(0, 3);
  const options = shuffle([target, ...others]);
  const payload: ChoicePayload = {
    prompt,
    options: options.map((l) => ({ text: text(l) })),
    correct: options.indexOf(target),
  };
  return { type: CHOICE_TYPE, payload };
}

/** FR-273: trace the letter, upper or lower case (print only; its strokes are the server plugin's). */
function trace({ letter }: Letter): Exercise {
  const character = shuffle(letter.split(' '))[0]!;
  return { type: STROKE_TRACE_TYPE, payload: { itemKey: `ru:letter:${character}`, character } };
}

const ASKS: readonly ((letter: Letter) => Exercise)[] = [
  (l) => choice(`What does ${l.letter} sound like?`, l, (m) => m.sound),
  (l) => choice(`Which letter is this: ${l.sound}?`, l, (m) => m.letter),
  (l) => choice(`How do you read ${withoutStress(l.word)}?`, l, (m) => m.said),
  trace,
];

export const alphabetMode: PracticeMode = {
  id: 'alphabet',
  title: 'The alphabet',
  description: 'The 33 Russian letters: what each sounds like, and reading short words.',
  recommendedFrom: { levelCode: 'A1', unit: 1 },
  generate: (count) => ({
    exercises: drawWithoutRepeats(
      count,
      (i) => ASKS[i % ASKS.length]!(ALL[Math.floor(Math.random() * ALL.length)]!),
      ({ payload }) => (payload as ChoicePayload).prompt ?? (payload as StrokeTracePayload).itemKey,
    ),
    cards: GROUPS.map(groupCard),
  }),
};

/** FR-273: cursive letters, optional handwriting practice in the Library only (no cards: the alphabet teaches the letters). */
export const cursiveMode: PracticeMode = {
  id: 'cursive',
  title: 'Cursive letters',
  description: 'Optional: trace the handwritten (cursive) Russian letters, upper and lower case.',
  recommendedFrom: { levelCode: 'A1', unit: 1 },
  generate: (count) => {
    const chars = ALL.flatMap(({ letter }) => letter.split(' '));
    // One shuffle of all 66 letters per 66 asked, so none repeats within a shuffle.
    const order = Array.from({ length: Math.ceil(count / chars.length) }, () =>
      shuffle(chars),
    ).flat();
    return {
      exercises: order.slice(0, count).map((character) => ({
        type: STROKE_TRACE_TYPE,
        payload: { itemKey: `ru:cursive:${character}`, character },
      })),
      cards: [],
    };
  },
};
