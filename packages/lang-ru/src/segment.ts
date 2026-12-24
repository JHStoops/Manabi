import type { AnalyzerToken, SegmentedTile } from '@manabi/core';
import { oncePer } from '@manabi/core';
import { stressed } from './stress';

// FR-238, #564: from the lexicon's tokens to tiles. The lexicon gives every reading of a word;
// here the words around it choose between them, for the whole sentence at once: each reading has a
// score of its own and one beside each reading of the word before (the Viterbi algorithm).
// shortcut: hand-made rules, which read the common sentence shapes and miss some rare ones. A
// wrong tile is fixed in the sentence editor (FR-238); use a trained tagger if there are too many.

type Reading = NonNullable<AnalyzerToken['others']>[number];

const words = (list: string) => new Set(list.split(' '));
const each = (list: string, cases: string): [string, readonly string[]][] =>
  list.split(' ').map((word) => [word, cases.split(' ')]);

/** The cases each preposition takes. */
const GOVERNS: ReadonlyMap<string, readonly string[]> = new Map([
  ...each('без для до из от у около после кроме вместо вокруг среди против ради из-за из-под возле мимо насчёт напротив вдоль внутри помимо относительно ввиду вследствие изнутри накануне посреди путём свыше', 'genitive'), // prettier-ignore
  ...each('к благодаря согласно вопреки навстречу', 'dative'),
  ...each('про через сквозь спустя', 'accusative'),
  ...each('над перед', 'instrumental'),
  ...each('между', 'instrumental genitive'),
  ...each('при', 'prepositional'),
  ...each('в на о', 'prepositional accusative'),
  ...each('по', 'dative prepositional accusative'),
  ...each('с', 'instrumental genitive accusative'),
  ...each('за под', 'instrumental accusative'),
]);
/** Phrases that take the genitive though the dictionary does not call them prepositions. */
const WITH_GENITIVE = words(
  'результате случае главе имени адрес силу мнению словам данным ходе рамках пределах числе области конце начале середине',
);
/** The cases a phrase takes: в соответствии с as с does, во время the genitive. */
function phraseGoverns({ pos, baseForm }: AnalyzerToken): readonly string[] | undefined {
  // Adverbs that also take a noun: вглубь ле́са.
  if (baseForm === 'вглубь' || baseForm === 'вблизи') return ['genitive'];
  if (!baseForm?.includes(' ')) return undefined;
  const last = baseForm.slice(baseForm.lastIndexOf(' ') + 1);
  return (
    GOVERNS.get(last) ??
    (pos[0] === 'preposition' || WITH_GENITIVE.has(last) ? ['genitive'] : undefined)
  );
}
const CASES = words('nominative genitive dative accusative instrumental prepositional');
const EXTRA_CASES: Readonly<Record<string, string>> = {
  partitive: 'genitive',
  locative: 'prepositional',
  // The form after 2, 3 and 4 of a few nouns: два часа́.
  paucal: 'genitive',
};
/** Words that a noun in the genitive follows. */
const AMOUNTS = words(
  'много мало немного немало сколько столько несколько больше меньше достаточно нет не́ было',
);
/** Said of everything: всё хорошо, всё ещё; but все люди. */
const AFTER_IT_ALL = words(
  'хорошо нормально ещё равно же так понятно ясно готово отлично правильно время просто верно возможно что лучше больше прекрасно плохо меньше',
);

const isWord = (token: AnalyzerToken | undefined): token is AnalyzerToken =>
  token !== undefined && token.pos[0] !== 'punctuation';
const readingsOf = (token: AnalyzerToken): Reading[] => {
  const { pos, baseForm, reading, others = [] } = token;
  return [{ pos, baseForm, ...(reading && { reading }) }, ...others];
};
const lower = (token: AnalyzerToken | undefined) =>
  isWord(token) ? token.surface.toLowerCase() : '';

const caseOf = ({ pos }: Reading): string | undefined => {
  const tag = pos.find((t) => CASES.has(t) || t in EXTRA_CASES);
  return tag && (EXTRA_CASES[tag] ?? tag);
};
const isNoun = ({ pos }: Reading) => pos[0] === 'noun';
/** A word that takes the case, gender and number of its noun. */
const isDescribing = (r: Reading) =>
  (r.pos[0] === 'adjective' ||
    r.pos[0] === 'determiner' ||
    r.pos[1] === 'participle' ||
    r.baseForm === 'который') &&
  caseOf(r) !== undefined;
const SMALL = words('preposition conjunction pronoun particle determiner number');
/** First of all a small word: как is “how”, not a form of кака. Раз is as often a noun. */
const isSmall = (token: AnalyzerToken) =>
  SMALL.has(token.pos[0] ?? '') && !/^(?:раз|том)$/.test(lower(token));
/** Whether a noun, with or without a word that describes it, may start here. */
const nounAt = (token: AnalyzerToken | undefined, test: (r: Reading) => boolean = () => true) =>
  isWord(token) &&
  readingsOf(token).some((r) => (isDescribing(r) || (isNoun(r) && !isSmall(token))) && test(r));
const isFinite = ({ pos }: Reading) =>
  pos[0] === 'verb' && !['infinitive', 'gerund', 'participle'].includes(pos[1] ?? '');

const FORMS = ['m', 'f', 'n', 'p'] as const;
/** The gender an adjective beside it takes, or p: книга f, книги p. */
const formOf = ({ pos }: Reading): string | undefined =>
  isNoun({ pos } as Reading) && pos.includes('p')
    ? 'p'
    : pos.includes('mf')
      ? undefined
      : FORMS.find((f) => pos.includes(f));

const agree = (a: Reading, b: Reading) => {
  const [first, second] = [formOf(a), formOf(b)];
  return caseOf(a) === caseOf(b) && (!first || !second || first === second);
};

const PERSONS: Readonly<Record<string, string>> = {
  я: '1s',
  ты: '2s',
  он: '3s',
  она: '3s',
  оно: '3s',
  мы: '1p',
  вы: '2p',
  они: '3p',
};
const PAST: Readonly<Record<string, string>> = { он: 'm', она: 'f', оно: 'n', мы: 'p', вы: 'p', они: 'p' }; // prettier-ignore

/** Whether a verb form can have this subject: он идёт, книга лежала. */
function fitsSubject(subject: Reading, { pos, baseForm }: Reading): boolean {
  if (baseForm === 'быть' && pos[1] === 'present') return true;
  const plural = subject.pos.includes('p');
  const person = isNoun(subject)
    ? plural
      ? '3p'
      : '3s'
    : (PERSONS[subject.baseForm ?? ''] ?? (plural ? '3p' : '3s'));
  if (pos[1] !== 'past') return pos[1] !== 'imperative' && pos.includes(person);
  const form = isNoun(subject) ? formOf(subject) : PAST[subject.baseForm ?? ''];
  return form === undefined || pos.includes(form);
}

/** What the words before decide about a word: the preposition and the amount it depends on. */
interface Place {
  small: boolean;
  surface: string;
  before: string;
  after: AnalyzerToken | undefined;
  /** The next two words. */
  ahead: readonly AnalyzerToken[];
  starts: boolean;
  /** The cases of the preposition whose noun this is or describes. */
  governed: readonly string[] | undefined;
  /** After an amount: много книг, пять книг; `two` after 2, 3 and 4: две книги. */
  amount: 'many' | 'two' | undefined;
  /** A verb behind in the clause. */
  hasVerb: boolean;
  /** The clause has a не before its verb. */
  negated: boolean;
  /** The clause ends in a noun and has no verb: это новое окно, but это окно новое. */
  names: boolean;
  /** The sentence is a question. */
  asks: boolean;
  /** The sentence speaks of a price, or an infinitive follows: сколько стоит, стоит подождать. */
  worth: boolean;
  /** Nothing else is said, as in a list of words. */
  alone: boolean;
}

/** Readings that hardly any sentence means, by the form with its stress. */
const RARE: ReadonlySet<string> = new Set([
  'а pronoun',
  'виски́ noun',
  'ве́сы noun',
  'весо́м adjective',
  'заросли́ verb',
  'замо́к verb',
  'берёг verb',
  'берег verb',
  'пари́ verb',
  'сто́ящий verb',
  'сто́ящая verb',
  'сто́ящее verb',
  'сто́ящие verb',
  'сто́ящего verb',
  'сто́ящей verb',
  'сто́ящему verb',
  'сто́ящим verb',
  'сто́ящем verb',
  'сто́ящих verb',
  'сто́ящими verb',
  'сто́ящую verb',
  'запрёт verb',
  'бе́гом noun',
  'люби́мая noun',
  'бы́ли noun',
  'роды́ noun',
  'пожа́луй verb',
  'уби́т adjective',
  'уби́та adjective',
  'уби́то adjective',
  'уби́ты adjective',
  'вра́чу noun',
  'солью́ verb',
  'сине́й verb',
  'хороше́й verb',
  'свеже́й verb',
  'забра́л noun',
  'здоро́во adjective',
  'кру́гом noun',
  'ко́рме noun',
  'наря́ду noun',
  'мо́жет adverb',
  'о́на adjective',
  'по́мочь noun',
  'рад noun',
  'сыр adjective',
  'сыра́ adjective',
  'хлеба́ noun',
  'благодаря́ verb',
  'молча́ verb',
  'пра́вила verb',
  'остальны́е noun',
  'остальны́х noun',
  'остальны́м noun',
  'остальны́ми noun',
]);

/** Words that share a form with a common one: дел, лет, готов, чай. */
const RARE_BASES = words(
  'деть чаять гот воздуха усталь леса старое новое зубрила урка минуть лучшее находятся лёт лука дал маять горячее мороженый первое второе третье ноша ежели вона го кой часа оный троп яблонь наслать хора иже купа большее многий разуметься метода',
);

/** Present participles that are words of their own; the others are forms of their verb. */
const OWN_WORDS = words(
  'следующий начинающий блестящий желающий подходящий учащийся проживающий отсутствующий соответствующий действующий окружающий текущий существующий выдающийся служащий верующий предстоящий развивающийся заведующий правящий присутствующий захватывающий предшествующий ведущий управляющий решающий составляющая командующий трудящийся преобладающий грядущий надлежащий настоящий будущий курящий',
);

const TWO = words('два две три четыре полтора полторы');

/** How well a reading fits its place, before its neighbours' readings are known. */
function fit(reading: Reading, place: Place): number {
  const {
    small,
    surface,
    before,
    after,
    ahead,
    starts,
    governed,
    amount,
    hasVerb,
    negated,
    asks,
    worth,
    alone,
  } = place;
  const [tag] = reading.pos;
  const is = caseOf(reading);
  let score = small && (tag === 'noun' || tag === 'verb') ? -10 : 0;
  // The names of letters: а, в, о.
  if (tag === 'noun' && surface.length === 1) score -= 10;
  if (RARE.has(`${reading.reading ?? surface} ${tag}`) || RARE_BASES.has(reading.baseForm ?? ''))
    score -= 14;
  // Свеже́й for свежее is only said; све́жей рыбы is what is written.
  if (reading.pos.includes('comparative') && surface.endsWith('ей')) score -= 8;
  // Са́мого лучшего, с са́мого утра is of самый; самого́ stands alone.
  if (
    reading.baseForm === 'сам' &&
    isWord(after) &&
    (/^(?:утра|начала|конца|детства)$/.test(lower(after)) || readingsOf(after).some(isDescribing))
  )
    score -= 8;
  // На второе рыба: a course of a meal; на второе место is second.
  if (
    tag === 'noun' &&
    /^(?:первое|второе)$/.test(surface) &&
    before === 'на' &&
    !nounAt(after, (r) => formOf(r) === 'n')
  )
    score += 20;
  // Я уже́ до́ма: at home; houses have a word that says so.
  if (reading.reading === 'дома́') score -= 3;
  // Танцу́ющая же́нщина: of танцевать, though dictionaries list some as adjectives or nouns too.
  if (
    (tag === 'adjective' || tag === 'noun') &&
    /[уюая]щий(?:ся)?$/.test(reading.baseForm ?? '') &&
    !OWN_WORDS.has(reading.baseForm!)
  )
    score -= 8;
  // На дне мо́ря: the bottom; на дне рожде́ния: the day.
  if (surface === 'дне' && before === 'на' && lower(after) !== 'рождения')
    score += reading.baseForm === 'дно' ? 4 : 0;
  // Стои́т на мосту́, but сто́ит до́рого.
  if (/^сто(?:ит|ят|ишь|им|ю)$/.test(surface) && !alone) {
    const somewhere = /^(?:[вкуо]|во|на|под|за|перед|около|там|тут|здесь|рядом|где)$/;
    const stands = !worth || somewhere.test(lower(after)) || somewhere.test(before);
    score += (reading.baseForm === 'стоять') === stands ? 4 : 0;
  }
  // Надо идти; but надо мной.
  if (surface === 'надо' && tag === 'preposition' && lower(after) !== 'мной') score -= 12;
  if (governed) {
    if (is) {
      // Че́рез де́сять лет: the number decides, though the preposition takes the accusative.
      const rank = amount && is === 'genitive' ? 0 : governed.indexOf(is);
      score += rank < 0 ? -6 : 6 - rank / 2;
      // На па́ру дней: a pair, not steam. В лесу́ has no other reading.
      if (reading.pos.includes('locative')) score -= 1;
    } else if (tag === 'verb' && isFinite(reading)) score -= 6;
  } else {
    // Only a preposition gives this case.
    if (is === 'prepositional') score -= 6;
    if (amount && is === 'genitive') {
      const singular = isNoun(reading) && reading.pos.includes('s');
      score += (amount === 'two') === singular || !isNoun(reading) ? 5 : 4;
    }
    if (is === 'nominative' && !hasVerb) score += 1;
    if (is === 'accusative' && hasVerb) score += 2;
    if (is === 'genitive' && hasVerb && negated) score += 2.5;
  }
  // Были проблемы: a clause needs its verb.
  if (isFinite(reading) && !hasVerb) score += 2;
  // Люби́мый, но́вый: the adjective, unless nothing else is written so.
  if (reading.pos[1] === 'participle') score -= 2;
  // Он зол, not “of ashes”. Обычно and the like stay adverbs.
  if (reading.pos[1] === 'short' && reading.pos[2] !== 'n' && !hasVerb && !small) score += 2;
  // Доро́га хорошая: the road; дорога́ is dear.
  if (surface === 'дорога' && reading.pos[1] === 'short' && isWord(after)) {
    score -= readingsOf(after).some((r) => isDescribing(r) && formOf(r) === 'f') ? 6 : 0;
  }
  if (reading.pos[1] === 'paucal') score += amount === 'two' ? 2 : -6;
  // Мой дом, not “wash!”; пять, not “back away!”.
  if (reading.pos[1] === 'imperative') score += !starts ? -4 : asks ? -1 : 1;
  // Пришли друзья: they came; пришли мне письмо: send me a letter.
  if (
    surface === 'пришли' &&
    reading.pos[1] === 'imperative' &&
    !/^(?:мне|нам|им|ему|ей)$/.test(lower(after))
  )
    score -= 6;
  // Есть is mostly “there is”; to eat after a verb: хочу есть.
  if (surface === 'есть') {
    const eat = reading.baseForm === 'есть';
    const wants = /^(?:хо[чт]|буд|мо[гж]|люб|пора|нечего|дай|можно|нельзя|надо|нужно|начал|стал)/;
    score += eat === wants.test(before) ? 3 : 0;
  }
  // Все пришли, все люди; but всё готово, всё время.
  if (surface === 'все') {
    const all = reading.reading === 'всё';
    // Все э́то зна́ют: the verb tells, and it may come a word later.
    const next = ahead.map((t) => readingsOf(t)[0]!).find(isFinite);
    const one = next
      ? !next.pos.some((t) => /^(?:p|[123]p)$/.test(t))
      : /^(?:это|хорошо)$/.test(lower(after));
    score += all === (one || AFTER_IT_ALL.has(lower(after))) ? 5 : -5;
    if (tag === 'adjective' || tag === 'interjection') score -= 8;
  }
  // Лет is years after a number, not flight.
  if (surface === 'лет' && reading.baseForm === 'год') score += 6;
  // Его, её, их beside a noun is whose: его книга.
  if (/^(?:его|её|ее|их)$/.test(surface) && reading.pos[1] === 'possessive') {
    score += nounAt(after) && !isSmall(after!) ? 7 : -4;
  }
  if (/^(?:его|её|ее|их)$/.test(surface) && tag === 'pronoun' && !is) score -= 8;
  // Это книга: “this is”; but это слово, это окно: this one.
  if (/^(?:э́то|это|всё|то)$/.test(reading.reading ?? surface)) {
    if (tag === 'determiner') {
      const neuter =
        nounAt(after, (r) => formOf(r) === 'n') && (surface === 'это' || !isSmall(after!));
      // Это яблоко, это новое окно: it says what a thing is.
      const whole = (starts && place.names) || /^чь?[яёеи]й?$/.test(before);
      score += !neuter
        ? -6
        : whole && surface === 'это'
          ? -12
          : starts && surface === 'это'
            ? 0.5
            : 4;
    }
  }
  return score;
}

/** How well two readings follow each other. */
function join(a: Reading, b: Reading, { amount }: Place): number {
  let score = 0;
  if (isDescribing(a) || (a.pos[0] === 'number' && caseOf(a))) {
    const nominal = isNoun(b) || isDescribing(b);
    // Две старые девы: after 2, 3 and 4 the adjective is plural and the noun is not.
    const few = amount === 'two' && a.pos.includes('p') && isNoun(b) && caseOf(b) === 'genitive';
    // Три сестры́, not три сёстры: only оди́н agrees with what it counts.
    const counts =
      a.pos[0] === 'number' &&
      a.baseForm !== 'один' &&
      /^(?:nomin|accus)ative$/.test(caseOf(a) ?? '');
    if (nominal && counts) score += caseOf(b) === 'genitive' ? 4 : 0;
    else if (nominal && (few || agree(a, b))) score += 4;
    else if (nominal && isDescribing(a)) score -= 2;
    // Новой живёт: an adjective has its noun.
    else if (isDescribing(a) && isFinite(b)) score -= 0.5;
  }
  // Книга брата.
  if (isNoun(a) && isNoun(b) && caseOf(b) === 'genitive') score += 3;
  const subject = caseOf(a) === 'nominative' && !isDescribing(a) && a.pos[0] !== 'number';
  if (subject && isFinite(b)) score += fitsSubject(a, b) ? 4 : -3;
  // Пришла весна: the verb first.
  if (isFinite(a) && caseOf(b) === 'nominative' && isNoun(b)) score += fitsSubject(b, a) ? 0.5 : -2;
  // Хочу читать, люблю петь.
  if (isFinite(a) && b.pos[1] === 'infinitive') score += 2;
  return score;
}

const startsSentence = (before: AnalyzerToken | undefined) =>
  !before || /^[.!?…:"«“—–-]/.test(before.surface);
/** Words that may stand between a preposition or an amount and its noun. */
const isInside = (token: AnalyzerToken) =>
  readingsOf(token).some((r) => isDescribing(r) || r.pos[0] === 'number' || r.pos[0] === 'adverb');

const PRICE =
  /^(?:сколько|столько|(?:не)?дорог[ои]|дороже|д[её]шево|дешевле|рубл|копе[ей]|доллар|евро$|тысяч|миллион|миллиард|ден[ье]г|труда$)/;
const isWorth = (tokens: readonly AnalyzerToken[], i: number) => {
  const next = tokens.slice(i + 1).filter((t) => lower(t) !== 'ли');
  return (
    tokens.some((t) => PRICE.test(lower(t))) ||
    (isWord(next[0]) && readingsOf(next[0])[0]!.pos[1] === 'infinitive') ||
    // Э́то сто́ит сто: a number alone.
    (isWord(next[0]) && readingsOf(next[0])[0]!.pos[0] === 'number' && !isWord(next[1]))
  );
};

/** What stands before each word and decides its case. */
function placeOf(tokens: readonly AnalyzerToken[], i: number): Place {
  let governed: readonly string[] | undefined;
  let amount: Place['amount'];
  for (let k = i - 1; k >= 0 && isWord(tokens[k]); k--) {
    const token = tokens[k]!;
    const { pos, baseForm } = token;
    const byPhrase = phraseGoverns(token);
    if (byPhrase || pos[0] === 'preposition') {
      governed = byPhrase ?? GOVERNS.get(baseForm ?? '');
      break;
    }
    // Нет мы́ла. But па́пы нет до́ма: he is not at home.
    if (lower(token) === 'нет' && lower(tokens[i]!) !== 'дома') {
      governed = ['genitive'];
      break;
    }
    const number = pos[0] === 'number' && !/^оди?н/.test(baseForm ?? '');
    if (!amount && (number || AMOUNTS.has(lower(token)))) {
      const digits = /^\d+$/.test(token.surface) ? token.surface : '';
      const few = digits ? /(?:^|[^1])[234]$/.test(digits) : TWO.has(lower(token));
      if (!/(?:^|[^1])1$/.test(digits)) amount = few ? 'two' : 'many';
    }
    if (!isInside(token)) break;
  }
  // About two hours, the number last: часа́ два, часа́ че́рез два.
  if (/^(?:часа|года)$/.test(lower(tokens[i]!))) {
    const next = tokens[i + 1]?.pos[0] === 'preposition' ? tokens[i + 2] : tokens[i + 1];
    if (TWO.has(lower(next))) amount = 'two';
  }
  let hasVerb = false;
  let negated = false;
  for (let k = i - 1; k >= 0 && isWord(tokens[k]); k--) {
    if (tokens[k]!.pos[0] === 'verb') hasVerb = true;
    if (lower(tokens[k]) === 'не') negated = true;
  }
  const rest: Reading[] = [];
  for (let k = i + 1; isWord(tokens[k]); k++) rest.push(readingsOf(tokens[k]!)[0]!);
  return {
    small: isSmall(tokens[i]!),
    surface: lower(tokens[i]),
    before: lower(tokens[i - 1]),
    after: tokens[i + 1],
    ahead: tokens.slice(i + 1, i + 3).filter(isWord),
    // Не ходи́те: an order too.
    starts: !isWord(tokens[lower(tokens[i - 1]) === 'не' ? i - 2 : i - 1]),
    // Два стола, but о двух столах: the preposition decides.
    governed,
    amount: governed && !['accusative'].some((c) => governed.includes(c)) ? undefined : amount,
    hasVerb,
    negated,
    names: rest.length > 0 && isNoun(rest.at(-1)!) && !rest.some(isFinite),
    asks: tokens.some((t) => t.surface.includes('?')),
    worth: isWorth(tokens, i),
    alone: tokens.filter(isWord).length === 1,
  };
}

/** Tom, whom the example sentences are full of (and Mary); the lexicon knows том as a volume. */
const TOM: Readonly<Record<string, string>> = {
  Том: 'nominative',
  Тома: 'genitive',
  Тому: 'dative',
  Томом: 'instrumental',
  Томе: 'prepositional',
};
const asName = (token: AnalyzerToken, before: AnalyzerToken | undefined): AnalyzerToken => {
  const { surface } = token;
  if (surface === 'Мэри') return { ...token, reading: 'мэ\u0301ри' };
  const is = TOM[surface];
  // Тому назад, Тома открывает: at the start of a sentence only the plain form is surely him.
  if (!is || (surface === 'Тому' && !isWord(before))) return token;
  const as = (c: string) => ({
    baseForm: 'Том',
    pos: ['noun', c, 's', 'm', 'animate', 'proper'],
    ...(surface !== 'Том' && { reading: surface.replace('о', 'о\u0301').toLowerCase() }),
  });
  return { ...token, ...as(is), others: is === 'genitive' ? [as('accusative')] : undefined };
};

/** У́тро moves its stress when it tells the time: с утра, семь часов утра, к утру, по утрам. */
function morning(tokens: readonly AnalyzerToken[], i: number): string | undefined {
  const surface = lower(tokens[i]);
  if (!/^утр(?:а|у|ам)$/.test(surface)) return undefined;
  let k = i - 1;
  // С са́мого утра́.
  while (isWord(tokens[k]) && isDescribing(readingsOf(tokens[k]!)[0]!)) k--;
  const before = lower(tokens[k]);
  const moves = {
    утра: i === 0 || /^(?:с|до|от|час(?:а|ов)?)$/.test(before) || tokens[k]?.pos[0] === 'number',
    утру: before === 'к',
    утрам: before === 'по',
  }[surface];
  return moves ? surface.replace(/[ау](?=м?$)/, '$&\u0301') : undefined;
}

/** The tokens with the reading that fits each one's place first, and the rest in `others`. */
function chooseReadings(read: readonly AnalyzerToken[]): AnalyzerToken[] {
  const tokens = read.map((token, i) => asName(token, read[i - 1]));
  // For each reading of each word: the best total up to it, and the reading before that gave it.
  const best: { score: number; from: number }[][] = [];
  const all = tokens.map(readingsOf);
  tokens.forEach((token, i) => {
    const place = isWord(token) ? placeOf(tokens, i) : undefined;
    const linked = isWord(tokens[i - 1]) ? place : undefined;
    best.push(
      all[i]!.map((reading, order) => {
        // The lexicon's order, most likely first, decides between close ones.
        const own = place ? fit(reading, place) - Math.min(order, 8) * 0.4 : 0;
        const before = best[i - 1];
        if (!before) return { score: own, from: -1 };
        const totals = before.map(
          (b, k) => b.score + (linked ? join(all[i - 1]![k]!, reading, linked) : 0),
        );
        const from = totals.indexOf(Math.max(...totals));
        return { score: own + totals[from]!, from };
      }),
    );
  });
  const chosen: AnalyzerToken[] = [];
  const last = best.at(-1);
  let at = last ? last.reduce((top, b, k) => (b.score > last[top]!.score ? k : top), 0) : -1;
  for (let i = tokens.length - 1; i >= 0; i--) {
    const { pos, baseForm, reading = null } = all[i]![at]!;
    const others = all[i]!.filter((_, k) => k !== at);
    chosen.unshift({
      ...tokens[i]!,
      pos,
      baseForm,
      reading,
      ...(others.length > 0 && { others }),
    });
    at = best[i]![at]!.from;
  }
  return chosen.map((token, i) => {
    const reading = morning(chosen, i);
    return reading ? { ...token, reading } : token;
  });
}
/** Once per sentence: `segment` and `detectGrammar` both read its tokens so. */
export const disambiguate = oncePer(chooseReadings);

/**
 * Words a learner sorts otherwise than the lexicon: надо было is быть, извините a set phrase, and
 * ничего a word of its own, часы mostly a clock (hours are counted: два часа, пять часов), цветы
 * flowers (colours are цвета).
 */
const LEARNED_AS: Readonly<Record<string, string>> = {
  'было particle': 'быть',
  извините: 'извините',
  здравствуйте: 'здравствуйте',
  часы: 'часы',
  цветы: 'цветок',
  ничего: 'ничего',
  разведённый: 'разведённый',
};

/**
 * FR-238: one tile per word, its reading with the stress. FR-235: names (a capital inside the
 * sentence, or a word the lexicon lacks with a capital at its start) and numbers in digits do not
 * count toward the level.
 */
export function segment(tokens: readonly AnalyzerToken[]): SegmentedTile[] {
  return disambiguate(tokens).flatMap((token, i, all) => {
    if (!isWord(token)) return [];
    const { surface, baseForm, pos } = token;
    const capital = /^\p{Lu}/u.test(surface);
    const proper = baseForm === null || pos.includes('proper');
    const name = capital && (proper || !startsSentence(all[i - 1]));
    const digits = pos[0] === 'number' && /^\d/.test(surface);
    const base =
      LEARNED_AS[surface.toLowerCase()] ??
      LEARNED_AS[`${baseForm} ${pos[0]}`] ??
      baseForm ??
      surface;
    return [
      {
        surface,
        base,
        reading: stressed(surface, token.reading),
        counted: !name && !digits,
      },
    ];
  });
}
