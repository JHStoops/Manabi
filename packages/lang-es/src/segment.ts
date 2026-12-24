import type { AnalyzerToken, SegmentedTile } from '@manabi/core';
import { oncePer } from '@manabi/core';

// FR-238, #524: from the lexicon's tokens to tiles. The lexicon gives every reading of a word;
// here the words around it choose between them.
// shortcut: hand-made rules, which read the common sentence shapes and miss some rare ones. A
// wrong tile is fixed in the sentence editor (FR-238); use a trained tagger if there are too many.

type Reading = Pick<AnalyzerToken, 'pos' | 'baseForm'>;

const words = (list: string) => new Set(list.split(' '));
const SUBJECTS = words(
  'yo tú él ella usted ustedes ellos ellas nosotros nosotras vosotros nadie alguien',
);
/** Pronouns that only a verb follows. La, lo, los and las are also articles. */
const CLITICS = words('me te se nos os le les');
const BEFORE_VERB = words('no quien quién ya nunca siempre también tampoco cualquiera');
/** Words that start a clause, which has a verb of its own. */
const CLAUSE = words(
  'que si porque cuando donde dónde cuándo cómo aunque mientras pero y e o ni qué',
);
const PAST = words('ayer anoche anteayer');
const TIMES = words('lunes martes miércoles jueves viernes sábados domingos veces días');
const INTENSIFIERS = words('muy tan demasiado bastante más');
/** Short commands that are also another word: ven (they see), haz (a beam). */
const COMMANDS = words('ven di haz ve pon sal ten');
const ARTICLES = words('la lo los las');
const ORDINALS = words('primera segunda tercera cuarta quinta sexta séptima octava décima');
/** Common names that are also a word once the capital of a sentence's start is gone: marta, lucía. */
const NAMES = words(
  'Ana Carla Carlos Carmen Diego Elena Emilio Felipe Jaime Juana Julia Julio Laura Linda ' +
    'Lucas Lucía Luis Marco Marcos Mario Marta Martín Miguel Olivia Pablo Paula Sara Simón Sofía',
);

const SMALL = words('preposition determiner conjunction');

const isWord = (token: AnalyzerToken | undefined): token is AnalyzerToken =>
  token !== undefined && token.pos[0] !== 'punctuation';
const readingsOf = (token: AnalyzerToken): Reading[] => [token, ...(token.others ?? [])];
const isNominal = ({ pos }: Reading) => ['noun', 'adjective', 'number'].includes(pos[0] ?? '');
const isFinite = ({ pos }: Reading) =>
  pos[0] === 'verb' && !['infinitive', 'gerund', 'participle'].includes(pos[1] ?? '');
const can = (token: AnalyzerToken | undefined, test: (r: Reading) => boolean) =>
  isWord(token) && readingsOf(token).some(test);
const lower = (token: AnalyzerToken | undefined) =>
  isWord(token) ? token.surface.toLowerCase() : '';

interface Place {
  /** The word is first of all a small one: para, una, sobre. Como is also often “I eat”. */
  small: boolean;
  /** The word itself, in lower case. */
  surface: string;
  /** The words beside it; the one before with its reading chosen. */
  before: AnalyzerToken | undefined;
  after: AnalyzerToken | undefined;
  /** The part of speech of the word before the one before: sano in sano y contento. */
  paired: string | undefined;
  /** The clause has a verb already. */
  verbBehind: boolean;
  /** The same, or further on a word that can only be a verb. */
  hasVerb: boolean;
  /** The word that opens the clause: que, cuando, ojalá. */
  opener: string;
  /** The sentence is an exclamation. */
  exclaimed: boolean;
  /** The sentence says ayer or the like. */
  past: boolean;
}

/** Words that open a clause whose verb may well be in the subjunctive. */
const WISHES = new Set([
  'que',
  'ojalá',
  'cuando',
  'aunque',
  'quizá',
  'quizás',
  'acaso',
  'donde',
  'cuanto',
]);

/** How well a reading fits its place; the lexicon's order, most likely first, decides a tie. */
function fit(reading: Reading, place: Place): number {
  const { small, surface, before, after, paired, verbBehind, hasVerb, opener, exclaimed, past } =
    place;
  const [tag, form, person] = reading.pos;
  const word = lower(before);
  const starts = !isWord(before);
  const finite = isFinite(reading);
  const third = person === '3s' || person === '3p';
  const indicative = !form?.startsWith('subjunctive') && form !== 'imperative';
  // Para, sobre and una are hardly ever a noun or a form of parar, sobrar or unir.
  let score = small && (tag === 'noun' || tag === 'verb') ? -8 : 0;
  // Estas son mis llaves: the music called son is rare.
  if (surface === 'son' && tag === 'noun') score -= 12;
  // La mía, las tuyas: the possessive, not a noun of its own.
  if (tag === 'noun' && /^(?:mí|tuy|suy)as?$/.test(surface)) score -= 12;
  // El tiempo pasa, pienso viajar: hardly ever a raisin or animal feed.
  if (
    /^(?:pasa|pienso|leo|haz|fumas?|hayas?|dejo|deje|llegues?|verme)$/.test(surface) &&
    tag === 'noun'
  )
    score -= 6;
  // A lo mejor miente: tells lies, not a mind or a form of mentar.
  // Date prisa: dar, not to date.
  if (surface === 'date' && reading.baseForm === 'datar') score -= 12;
  if (/^mienten?$/.test(surface) && reading.baseForm !== 'mentir') score -= 24;
  // Cuyo nombre he olvidado: always haber. Si la ves: see, not the name of the letter.
  if (/^(?:he|ves)$/.test(surface) && finite) score += 14;
  // Dale la bandeja: give, not the interjection. Nadie sale: hardly ever from salar.
  if (surface === 'dale' && finite) score += 8;
  if (/^sales?$/.test(surface) && reading.baseForm === 'salar') score -= 12;
  // ¡Qué concierto tan largo!: a noun, not “I agree on”.
  if (tag === 'noun' && word === 'qué' && /^(?:tan|más)$/.test(lower(after))) score += 6;
  // ¿Qué libro?
  if (tag === 'noun' && word === 'qué' && !isWord(after) && surface.endsWith('o')) score += 6;
  // Más comida: food, not eaten.
  if (surface === 'comida' && tag === 'noun') score += 4;
  if (starts && isWord(after)) {
    const adjectiveNext = after.pos[0] === 'adjective';
    // Ven aquí, di la verdad; sé amable, but sé la verdad.
    if (COMMANDS.has(surface) && form === 'imperative' && person === '2s') score += 9;
    if (surface === 'sé' && form === 'imperative' && adjectiveNext) score += 9;
    // Venga conmigo: come, not the exclamation.
    if (surface === 'venga' && reading.baseForm === 'venir') score += 9;
    // Vino sin avisar, but vino tinto.
    if (surface === 'vino' && finite && !adjectiveNext) score += 5;
    // Gana mucho dinero, compra el pan: a noun is not followed by an article.
    if (finite && person === '3s' && after.pos[0] === 'determiner' && !hasVerb) score += 4;
  }
  // Mi segunda casa: not the second of a minute, nor a quarter.
  if (ORDINALS.has(surface) && can(after, ({ pos }) => pos[0] === 'noun'))
    score += tag === 'adjective' ? 8 : 0;
  // Así que me acosté: so, not “seize”.
  if (surface === 'así' && finite) score -= 12;
  // Pasé el día nadando: hardly ever anything but the verb.
  if (form === 'gerund') score += 3;
  // Estimada señora: dear, not a form of estimar.
  if (/^estimad[oa]s?$/.test(surface) && tag === 'adjective' && isWord(after)) score += 6;
  // ¡Qué frío hace!: hardly ever “I fry”.
  if (surface === 'frío' && finite) score -= 12;
  // Las cuatro y media.
  if (surface === 'media' && word === 'y') score += tag === 'adjective' ? 6 : 0;
  // ¿Cuánto cuesta la bicicleta?
  if (surface === 'cuesta' && finite && word === 'cuánto') score += 12;
  // No para de llover; se sienta en la silla.
  if (surface === 'para' && word === 'no' && finite) score += 12;
  if (reading.baseForm === 'sentar' && CLITICS.has(word) && lower(after) === 'en') score += 3;

  if (CLITICS.has(word) || SUBJECTS.has(word) || BEFORE_VERB.has(word)) {
    score += finite ? 4 : isNominal(reading) ? -2 : 0;
  }
  if (isWord(before)) {
    const [previous] = before.pos;
    if (previous === 'determiner') score += isNominal(reading) ? 5 : finite ? -4 : 0;
    if (previous === 'pronoun' && ARTICLES.has(word) && finite) score += 5;
    if (previous === 'preposition') score += finite ? -4 : form === 'infinitive' ? 1 : 0;
    if (previous === 'adjective' && tag === 'noun') score += 1;
    if (previous === 'verb' && form === 'infinitive') score += 3;
    // Muy cara, not the face; es casada, not a form of casar.
    if (INTENSIFIERS.has(word)) {
      if (tag === 'adjective' || tag === 'adverb') score += 6;
      else if (tag === 'noun' && word !== 'muy' && word !== 'tan') score += 4;
    }
    // Películas divertidas.
    if (previous === 'noun' && tag === 'adjective') score += 1;
    // Los martes estudio, a veces canto.
    if (TIMES.has(word) && finite && person === '1s' && indicative && !hasVerb) score += 5;
    if (['ser', 'estar'].includes(before.baseForm ?? '') && tag === 'adjective') score += 2;
    // Sano y contento: two of a kind, not contento from contentar.
    if (/^[yeou]$/.test(word) && paired === tag && tag !== 'verb') score += 5;
    // Corta la cebolla y pela las papas: the noun would have its article.
    if (word === 'y' && finite && /^[23]s$/.test(person ?? '') && ARTICLES.has(lower(after)))
      score += 6;
    if (before.baseForm === 'haber' && form === 'participle') score += 4;
    // Fue construido por: the verb, not the adjective.
    if (before.baseForm === 'ser' && form === 'participle' && lower(after) === 'por') score += 6;
    // La casa en la que vivía era vieja: an age has its article.
    if (
      surface === 'era' &&
      tag === 'noun' &&
      previous !== 'determiner' &&
      previous !== 'adjective'
    )
      score -= 8;
    if (before.baseForm === 'estar' && form === 'gerund') score += 4;
    // Mi hermano compra, María cocina; but la ropa limpia está…
    const subject = previous === 'noun' || before.baseForm === null;
    if (subject && finite && third && indicative && !hasVerb) score += 4;
    // Quiero que Ana baile, ojalá todo salga bien.
    const all = /^tod[oa]s?$/.test(word);
    const wisher =
      subject ||
      all ||
      word === 'ojalá' ||
      (/^(?:adverb|pronoun)$/.test(previous!) && !CLITICS.has(word));
    const open = opener !== 'cuanto' || /^(?:más|menos)$/.test(word);
    if (WISHES.has(opener) && open && wisher && form?.startsWith('subjunctive') && !hasVerb)
      score += all ? 14 : 7;
    // Cuanto más cuesta, menos venden.
    if (opener === 'cuanto' && /^(?:más|menos)$/.test(word) && finite && !hasVerb) score += 8;
    // Mañana trabajo, ahora como.
    if (previous === 'adverb' && finite && person === '1s' && indicative && !hasVerb) score += 4;
    // El médico cura: a noun, unless another follows: el viejo amigo.
    const nounNext =
      can(after, ({ pos }) => pos[0] === 'noun') &&
      !can(after, (r) => isFinite(r) && r.pos[2] === '3s');
    if (previous === 'determiner' && tag === 'noun' && !nounNext) score += 1;
    // El hermano que vino, dónde compras; but qué libro, y compra.
    if ((word === 'que' || word === 'si') && finite && !verbBehind) score += hasVerb ? 6 : 4;
    else if (CLAUSE.has(word) && finite && form !== 'imperative' && !hasVerb) {
      if (!third) score += 4;
      else if (!['qué', 'y', 'e', 'o', 'ni'].includes(word)) score += 2;
    }
  }
  // Rosa vive aquí: a name, as a noun would have its article.
  if (
    starts &&
    form === 'proper' &&
    surface !== 'como' &&
    (can(after, isFinite) || CLITICS.has(lower(after)) || lower(after) === 'no')
  )
    score += 3;
  // Trabajo en casa, tomo leche: a yo form starts a sentence, a bare noun does not.
  if (starts && finite && person === '1s' && indicative && isWord(after) && !hasVerb) score += 4;

  if (finite) {
    if (hasVerb) score -= 2;
    // Fue a casa, se fue: ir. Fue médico: ser.
    const goes =
      /^(?:al?|hacia|hasta)$/.test(lower(after)) || (CLITICS.has(word) && surface !== 've');
    if (reading.baseForm === 'ir' && goes) score += 3;
    if (form === 'preterite' && past) score += 3;
    if (form === 'imperative') score += exclaimed && starts ? 3 : person === '2s' ? -1 : 0;
    if (form === 'subjunctive-present') score += word === 'que' ? 2 : starts ? -1 : 0;
  }

  if (ARTICLES.has(surface) && isWord(after)) {
    // A la una: not a form of unir.
    const one = lower(after) === 'una';
    const verb = !one && can(after, isFinite);
    const adjectival = can(after, (r) => r.pos[0] === 'adjective') && lower(after) !== 'leo';
    // Lo bueno, but never lo and a noun: lo compra.
    const nominal =
      surface === 'lo'
        ? adjectival
        : one || (!/^(?:ves|hayas?)$/.test(lower(after)) && can(after, isNominal));
    // No la cocina, él la ayuda, me lo compra.
    const object =
      CLITICS.has(word) ||
      SUBJECTS.has(word) ||
      word === 'no' ||
      word === 'ya' ||
      (!hasVerb && /^(?:nunca|siempre|también|tampoco|dónde|cuándo|cómo)$/.test(word));
    if (tag === 'pronoun' && verb) score += !nominal ? 3 : object ? 6 : 0;
    // La casa en la que vivo, la de Ana: the article.
    const alone = surface !== 'lo' && /^(?:que|de)$/.test(lower(after));
    if (tag === 'determiner') score += nominal || alone ? 2 : -3;
  }
  return score;
}

const startsSentence = (before: AnalyzerToken | undefined) =>
  !before || /^[.!?¿¡…:"«“—-]/.test(before.surface);

/** Marta trabaja, Lucía y Ana; but Julio es un mes. */
const isGivenName = (
  { surface }: AnalyzerToken,
  before: AnalyzerToken | undefined,
  after: AnalyzerToken | undefined,
) =>
  NAMES.has(surface) &&
  startsSentence(before) &&
  isWord(after) &&
  !(surface === 'Julio' && ['es', 'tiene'].includes(lower(after)));
const asName = (token: AnalyzerToken): AnalyzerToken => ({
  ...token,
  baseForm: null,
  pos: ['noun', 'proper'],
  others: undefined,
});

/** The tokens with the reading that fits each one's place first, and the rest in `others`. */
function chooseReadings(read: readonly AnalyzerToken[]): AnalyzerToken[] {
  const tokens = read.map((t, i) => (isGivenName(t, read[i - 1], read[i + 1]) ? asName(t) : t));
  const chosen: AnalyzerToken[] = [];
  const exclaimed = tokens.some((t) => /[¡!]/.test(t.surface));
  const past = tokens.some((t) => PAST.has(lower(t)));
  const startsClause = (i: number) => !isWord(tokens[i]) || CLAUSE.has(lower(tokens[i]));
  /** A word from `i` on, in the same clause, that can only be a verb. */
  const verbAhead = (i: number): boolean => {
    for (let k = i; k < tokens.length && !startsClause(k); k++)
      if (readingsOf(tokens[k]!).every(isFinite)) return true;
    return false;
  };
  let verbBehind = false;
  let opener = '';
  tokens.forEach((token, i) => {
    if (startsClause(i)) verbBehind = false;
    if (startsClause(i) || WISHES.has(lower(token))) opener = lower(token);
    const place: Place = {
      small: lower(token) !== 'como' && (SMALL.has(token.pos[0] ?? '') || lower(token) === 'uno'),
      surface: lower(token),
      before: chosen[i - 1],
      after: tokens[i + 1],
      paired: chosen[i - 2]?.pos[0],
      verbBehind,
      hasVerb: verbBehind || verbAhead(i + 1),
      opener,
      exclaimed,
      past,
    };
    const [first, ...others] = readingsOf(token)
      .map((reading, order) => ({ reading, order, score: fit(reading, place) }))
      .sort((a, b) => b.score - a.score || a.order - b.order)
      .map(({ reading: { pos, baseForm } }) => ({ pos, baseForm }));
    if (isFinite(first!)) verbBehind = true;
    chosen.push({ ...token, ...first!, ...(token.others && { others }) });
  });
  return chosen;
}
/** Once per sentence: `segment` and `detectGrammar` both read its tokens so. */
export const disambiguate = oncePer(chooseReadings);

/** Words the lexicon and a learner sort differently: ella is a word, not a form of él. */
const LEARNED_AS: Readonly<Record<string, string>> = {
  'ella pronoun': 'ella',
  'ellas pronoun': 'ella',
  'una determiner': 'un',
  'unas determiner': 'un',
  'unos determiner': 'un',
  'hace preposition': 'hacer',
  'e conjunction': 'y',
  'u conjunction': 'o',
  // Eyeglasses, not two of a lens.
  'lentes noun': 'lentes',
  'computadoras adjective': 'computadora',
  'ocupada adjective': 'ocupado',
  'matemáticas noun': 'matemática',
  'juntos adverb': 'junto',
  'juntos adjective': 'junto',
  'juntas adjective': 'junto',
};

/** Larguísimo is largo, cansadísimas is cansado: the lexicon lacks most of these forms. */
const plainOf = (base: string) =>
  base
    .replace(/guísim[oa]s?$/, 'go')
    .replace(/quísim[oa]s?$/, 'co')
    .replace(/([ai])dísim[oa]s?$/, '$1do');

/**
 * FR-238: one tile per word. FR-235: names (a capital inside the sentence, or a word the lexicon
 * lacks with a capital at its start) and numbers in digits do not count toward the level.
 */
export function segment(tokens: readonly AnalyzerToken[]): SegmentedTile[] {
  return disambiguate(tokens).flatMap((token, i, all) => {
    if (!isWord(token)) return [];
    const { surface, baseForm, pos } = token;
    const capital = /^\p{Lu}/u.test(surface);
    const proper = baseForm === null || pos[1] === 'proper';
    const name = capital && (proper || !startsSentence(all[i - 1]));
    const digits = pos[0] === 'number' && /^\d/.test(surface);
    // A name keeps its own spelling: Rosa is not the color.
    const base = name
      ? surface
      : (LEARNED_AS[`${lower(token)} ${pos[0]}`] ?? plainOf(baseForm ?? surface));
    return [{ surface, base, reading: surface, counted: !name && !digits }];
  });
}
