import type { AnalyzerToken, SegmentedTile } from '@manabi/core';

// FR-238, #524: from the lexicon's tokens to tiles. The lexicon gives every reading of a word;
// here the words around it choose between them.
// shortcut: hand-made rules, which read the common sentence shapes and miss some rare ones. A
// wrong tile is fixed in the sentence editor (FR-238); use a trained tagger if there are too many.

type Reading = Pick<AnalyzerToken, 'pos' | 'baseForm'>;

const words = (list: string) => new Set(list.split(' '));
const SUBJECTS = words('yo tú él ella usted ustedes ellos ellas nosotros nosotras vosotros');
/** Pronouns that only a verb follows. La, lo, los and las are also articles. */
const CLITICS = words('me te se nos os le les');
const BEFORE_VERB = words('no quien quién ya nunca siempre también tampoco');
/** Words that start a clause, which has a verb of its own. */
const CLAUSE = words(
  'que si porque cuando donde dónde cuándo cómo aunque mientras pero y e o ni qué',
);
const PAST = words('ayer anoche anteayer');
const ARTICLES = words('la lo los las');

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
  /** The clause has a verb already. */
  verbBehind: boolean;
  /** The same, or further on a word that can only be a verb. */
  hasVerb: boolean;
  /** The sentence is an exclamation. */
  exclaimed: boolean;
  /** The sentence says ayer or the like. */
  past: boolean;
}

/** How well a reading fits its place; the lexicon's order, most likely first, decides a tie. */
function fit(reading: Reading, place: Place): number {
  const { small, surface, before, after, verbBehind, hasVerb, exclaimed, past } = place;
  const [tag, form, person] = reading.pos;
  const word = lower(before);
  const starts = !isWord(before);
  const finite = isFinite(reading);
  const third = person === '3s' || person === '3p';
  const indicative = !form?.startsWith('subjunctive') && form !== 'imperative';
  // Para, sobre and una are hardly ever a noun or a form of parar, sobrar or unir.
  let score = small && (tag === 'noun' || tag === 'verb') ? -8 : 0;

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
    if (before.baseForm === 'haber' && form === 'participle') score += 4;
    if (before.baseForm === 'estar' && form === 'gerund') score += 4;
    // Mi hermano compra, María cocina; but la ropa limpia está…
    const subject = previous === 'noun' || before.baseForm === null;
    if (subject && finite && third && indicative && !hasVerb) score += 4;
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
    (can(after, isFinite) || CLITICS.has(lower(after)) || lower(after) === 'no')
  )
    score += 3;
  // Trabajo en casa, tomo leche: a yo form starts a sentence, a bare noun does not.
  if (starts && finite && person === '1s' && indicative && isWord(after) && !hasVerb) score += 4;

  if (finite) {
    if (hasVerb) score -= 2;
    // Fue a casa, se fue: ir. Fue médico: ser.
    const goes = /^(?:al?|hacia|hasta)$/.test(lower(after)) || CLITICS.has(word);
    if (reading.baseForm === 'ir' && goes) score += 3;
    if (form === 'preterite' && past) score += 3;
    if (form === 'imperative') score += exclaimed && starts ? 3 : person === '2s' ? -1 : 0;
    if (form === 'subjunctive-present') score += word === 'que' ? 2 : starts ? -1 : 0;
  }

  if (ARTICLES.has(surface) && isWord(after)) {
    const verb = can(after, isFinite);
    const nominal = can(after, isNominal);
    // No la cocina, él la ayuda, me lo compra.
    const object = CLITICS.has(word) || SUBJECTS.has(word) || word === 'no' || word === 'ya';
    if (tag === 'pronoun' && verb) score += !nominal ? 3 : object ? 6 : 0;
    // Lo bueno, but never lo and a noun: lo compra.
    const article = surface === 'lo' ? can(after, (r) => r.pos[0] === 'adjective') : nominal;
    if (tag === 'determiner') score += article ? 2 : -3;
  }
  return score;
}

/** The tokens with the reading that fits each one's place first, and the rest in `others`. */
export function disambiguate(tokens: readonly AnalyzerToken[]): AnalyzerToken[] {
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
  tokens.forEach((token, i) => {
    if (startsClause(i)) verbBehind = false;
    const place: Place = {
      small: lower(token) !== 'como' && SMALL.has(token.pos[0] ?? ''),
      surface: lower(token),
      before: chosen[i - 1],
      after: tokens[i + 1],
      verbBehind,
      hasVerb: verbBehind || verbAhead(i + 1),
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

const startsSentence = (before: AnalyzerToken | undefined) =>
  !before || /^[.!?¿¡…:"«“—-]/.test(before.surface);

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
    const base = name || baseForm === null ? surface : baseForm;
    return [{ surface, base, reading: surface, counted: !name && !digits }];
  });
}
