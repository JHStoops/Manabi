import {
  answerCheckPayloadSchema,
  conjugatePayloadSchema,
  dictationPayloadSchema,
  typedAnswerPayloadSchema,
} from '@manabi/core';
import type { AnalyzerToken, AnswerText, GeneratorContext, Item, PracticeMode } from '@manabi/core';
import { spanish } from './index';
import type { WordData } from './index';

import { readDate, readNumber, readPrice, readTime } from './numbers';
import { soundKey, takesEl } from './words';

// #524: the Spanish plugin (FR-240, FR-241).

let id = 0;
const item = (type: string, data: Record<string, unknown>): Item => ({
  id: ++id,
  courseId: 1,
  key: `es:${type}:${String(data.written ?? data.pattern)}`,
  type,
  levelCode: 'A1',
  data,
  overrides: {},
  source: null,
  datasetVersion: null,
  archivedAt: null,
});
type Sense = WordData['senses'][number];
const word = (written: string, tag: Sense['partsOfSpeech'][number], meaning: string, more = {}) =>
  item('word', { written, senses: [{ partsOfSpeech: [tag], meanings: [meaning] }], ...more });

const casa = word('casa', 'noun', 'house', { gender: 'f', plural: 'casas' });
const agua = word('agua', 'noun', 'water', { gender: 'f', plural: 'aguas' });
const estudiante = word('estudiante', 'noun', 'student', { gender: 'mf', plural: 'estudiantes' });
const hablar = word('hablar', 'verb', 'to speak');
const taught = [casa, agua, estudiante, hablar, word('pan', 'noun', 'bread', { gender: 'm' })];
const context: GeneratorContext = { sectionLevel: 'A1', taughtItems: taught, sentences: [] };

test('no Japanese-only feature, and letters for the keyboard (FR-241)', () => {
  expect(Object.values(spanish.features)).toEqual([false, false, false, false]);
  expect(spanish.inputKeys).toContain('ñ');
  expect(spanish.convertInput('agua', 'target')).toBe('agua');
  expect(spanish.annotate([], [], 'always')).toEqual([]);
});

describe('cards', () => {
  const card = (i: Item) => {
    const { term, reading, meaning, spoken } = spanish.teachingCard(i, 'A1');
    return [term, reading, meaning, spoken];
  };
  it('shows a noun with its article, and what cannot be guessed from the word', () => {
    expect(card(casa)).toEqual(['la casa', null, 'house', 'la casa']);
    expect(card(agua)).toEqual(['el agua', 'las aguas', 'water', 'el agua']);
    expect(card(estudiante)).toEqual([
      'el/la estudiante',
      null,
      'student',
      'el estudiante, la estudiante',
    ]);
    const luz = word('luz', 'noun', 'light', { gender: 'f', plural: 'luces' });
    const senses = [
      ['to open', 'to unlock', 'to start', 'to turn on'],
      ['to begin', 'to clear', 'x'],
      ['y'],
    ];
    const abrir = word('abrir', 'verb', 'to open');
    const data = {
      ...(abrir.data as object),
      senses: senses.map((meanings) => ({ partsOfSpeech: ['verb'], meanings })),
    };
    expect(card({ ...abrir, data })[2]).toBe('to open, to unlock, to start; to begin, to clear');
    const one = { ...data, senses: data.senses.slice(0, 1) };
    expect(card({ ...abrir, data: one })[2]).toBe('to open, to unlock, to start, to turn on');
    expect(card(luz)[1]).toBe('las luces');
    const trips = word('vacaciones', 'noun', 'vacation', { gender: 'f', pluralOnly: true });
    expect(card(trips)[0]).toBe('las vacaciones');
    expect(card(word('gato', 'noun', 'cat', { gender: 'm', feminine: 'gata' }))[1]).toBe('la gata');
    expect(card(word('rojo', 'adjective', 'red', { feminine: 'roja' }))[1]).toBe('roja');
  });

  it('shows the yo form of a verb only when it is irregular', () => {
    expect(card(hablar)).toEqual(['hablar', null, 'to speak', 'hablar']);
    expect(card(word('tener', 'verb', 'to have'))[1]).toBe('yo tengo');
    expect(card(word('acostarse', 'verb', 'to go to bed'))[1]).toBe('yo me acuesto');
  });

  it('shows the él form of a verb said of things, and no article on what is mostly no noun', () => {
    expect(card(word('llover', 'verb', 'to rain'))[1]).toBe('llueve');
    expect(card(word('gustar', 'verb', 'to please'))[1]).toBeNull();
    const manana = item('word', {
      written: 'mañana',
      gender: 'f',
      senses: [
        { partsOfSpeech: ['adverb'], meanings: ['tomorrow'] },
        { partsOfSpeech: ['noun'], meanings: ['morning'] },
      ],
    });
    expect(card(manana)[0]).toBe('mañana');
  });

  it('shows a grammar point by its pattern, and invalid data by its key', () => {
    const point = item('grammar', { pattern: 'ir a + infinitive', meaning: 'going to' });
    expect(card(point)).toEqual(['ir a + infinitive', null, 'going to', '']);
    expect(card(item('word', { written: '' }))[0]).toBe('es:word:');
  });

  it('knows which feminine nouns take el', () => {
    expect(['agua', 'alma', 'área', 'hambre', 'águila', 'aula'].map(takesEl)).not.toContain(false);
    expect(['amiga', 'casa', 'ciudad', 'actriz', 'abeja', 'habitación', 'hache'].map(takesEl)).not.toContain(true); // prettier-ignore
  });

  it('gives words a clip and grammar points none (FR-130)', () => {
    expect(spanish.itemReading({ ...casa, overrides: { written: 'casita' } })).toBe('la casita');
    expect(spanish.itemReading(item('grammar', { pattern: 'x' }))).toBeNull();
  });
});

describe('checking answers (FR-143)', () => {
  const es = (text: string, words = 1): AnswerText => ({
    text,
    tiles: Array.from({ length: words }, () => ({ surface: text, base: text, reading: text })),
  });
  const en = (text: string): AnswerText => ({ text, tiles: [] });
  const check = (given: string, ...accept: AnswerText[]) => {
    const r = spanish.checkAnswer(given, accept, false);
    return r.result === 'near-miss' ? r.hint : r.result;
  };

  it('ignores case, punctuation and spaces', () => {
    expect(check('como estás', es('¿Cómo estás?', 2))).toBe('Watch the accents: ¿Cómo estás?');
    expect(check(' cómo  ESTÁS ', es('¿Cómo estás?', 2))).toBe('correct');
  });

  it('gives a hint for a wrong accent or article, and no other tolerance', () => {
    expect(check('manana', es('mañana'))).toBe('Watch the accents: mañana');
    expect(check('el casa', es('la casa'), es('casa'))).toBe('Watch the article: la casa');
    expect(check('casa', es('la casa'), es('casa'))).toBe('correct');
    expect(check('habla', es('hablo'))).toBe('wrong');
    expect(check('el pan', es('La pan es buena', 4))).toBe('wrong');
    expect(check('', es('la'))).toBe('wrong');
  });

  it('is wrong when the accent makes another form of the verb', () => {
    const past = { text: 'habló', tiles: [{ surface: 'habló', base: 'hablar', reading: 'habló' }] };
    expect(check('hablo', past)).toBe('wrong');
    const is = { text: 'está', tiles: [{ surface: 'está', base: 'estar', reading: 'está' }] };
    expect(check('esta', is)).toBe('Watch the accents: está');
  });

  it('forgives a typo and a leading word in English', () => {
    expect(check('speak', en('to speak'))).toBe('correct');
    expect(check('the house', en('house'))).toBe('correct');
    expect(check('dont', en("don't"))).toBe('correct');
    expect(check('huose', en('house'))).toBe('Watch your spelling');
    expect(check('hous', en('house'))).toBe('Watch your spelling');
    expect(check('car', en('cat'))).toBe('wrong');
  });

  it('normalizes by the language the exercise accepts', () => {
    const exercise = { type: 'typed_answer', payload: { accept: [en('house')] } };
    expect(spanish.normalizeAnswer('The House!', { exercise })).toBe('house');
    expect(spanish.normalizeAnswer('¡La Casa!', {})).toBe('la casa');
  });
});

describe('sentences', () => {
  const token = (surface: string, base: string | null, ...readings: string[]): AnalyzerToken => {
    const [first, ...rest] = readings.map((r) => {
      const [tags, other] = r.split('/');
      return { pos: tags!.split(' ').filter(Boolean), baseForm: other ?? base };
    });
    return {
      surface,
      pos: first?.pos ?? [],
      baseForm: first?.baseForm ?? base,
      conjugationType: null,
      conjugationForm: null,
      reading: null,
      ...(rest.length > 0 && { others: rest }),
    };
  };
  const mark = (surface: string) => token(surface, null, 'punctuation');
  const vino = token('vino', 'vino', 'noun m s', 'verb preterite 3s/venir');
  const el = token('El', 'el', 'determiner m s');
  const bases = (...tokens: AnalyzerToken[]) => spanish.segment(tokens).map((t) => t.base);

  it('chooses the reading that fits its neighbours', () => {
    expect(bases(el, vino)).toEqual(['el', 'vino']);
    expect(bases(token('Ella', 'ella', 'pronoun'), vino)).toEqual(['ella', 'venir']);
    expect(bases(token('no', 'no', 'adverb'), vino)).toEqual(['no', 'venir']);
  });

  // Tokens as the lexicon gives them (#525), most likely reading first.
  const LEXICON: Record<string, string[]> = {
    que: ['conjunction/que'],
    qué: ['pronoun/qué', 'determiner/qué'],
    no: ['adverb/no', 'noun m s/no'],
    me: ['pronoun/me'],
    lo: ['determiner s article/el', 'pronoun m s object/lo'],
    la: ['determiner f s article/el', 'pronoun f s object/lo'],
    el: ['determiner m s article/el'],
    él: ['pronoun/él'],
    una: ['determiner f s/uno', 'verb subjunctive-present 3s/unir'],
    para: ['preposition/para', 'verb present 3s/parar'],
    a: ['preposition/a', 'noun f s/a'],
    en: ['preposition/en'],
    hermano: ['noun m s/hermano'],
    médico: ['adjective m s/médico', 'noun m s/médico'],
    trabajo: ['noun m s/trabajo', 'verb present 1s/trabajar'],
    como: ['conjunction/como', 'verb present 1s/comer'],
    pan: ['noun m s/pan'],
    compra: ['verb present 3s/comprar', 'noun f s/compra', 'verb imperative 2s/comprar'],
    compras: ['noun f p/compra', 'verb present 2s/comprar'],
    cocina: ['noun f s/cocina', 'verb present 3s/cocinar', 'verb imperative 2s/cocinar'],
    habla: ['noun f s/habla', 'verb present 3s/hablar', 'verb imperative 2s/hablar'],
    hablamos: ['verb present 1p/hablar', 'verb preterite 1p/hablar'],
    ayer: ['adverb/ayer'],
    es: ['verb present 3s/ser'],
    alto: ['adjective m s/alto'],
    casa: ['noun f s/casa', 'verb present 3s/casar'],
    limpia: ['adjective f s/limpio', 'verb present 3s/limpiar'],
    fue: ['verb preterite 3s/ser', 'verb preterite 3s/ir'],
    poder: ['noun m s/poder', 'verb infinitive/poder'],
    quiero: ['verb present 1s/querer'],
    vino: ['noun m s/vino', 'verb preterite 3s/venir'],
    rosa: ['noun f s/rosa'],
    estas: ['determiner f p/este', 'pronoun f p/este'],
    son: ['noun m s/son', 'verb present 3p/ser'],
    llaves: ['noun f p/llave'],
    muy: ['adverb/muy'],
    contento: ['verb present 1s/contentar', 'adjective m s/contento'],
    cara: ['noun f s/cara', 'adjective f s/caro'],
    casadas: ['verb participle f p/casar', 'adjective f p/casado'],
  };
  const analyze = (text: string) =>
    (text.match(/\p{L}+|[^\s\p{L}]/gu) ?? []).map((part) => {
      if (!/\p{L}/u.test(part)) return mark(part);
      const names = part === 'Rosa' ? ['noun proper f s/Rosa'] : [];
      return token(part, null, ...(LEXICON[part.toLowerCase()] ?? []), ...names);
    });
  it.each([
    ['El hermano habla', 'el hermano hablar'],
    ['Juan vino ayer', 'Juan venir ayer'],
    ['El vino vino ayer', 'el vino venir ayer'],
    ['El hermano que vino es alto', 'el hermano que venir ser alto'],
    ['¿Qué compras?', 'qué comprar'],
    ['Me lo compra', 'me lo comprar'],
    ['Lo compra el hermano', 'lo comprar el hermano'],
    ['No la cocina', 'no lo cocinar'],
    ['La cocina es alto', 'el cocina ser alto'],
    ['Trabajo en casa', 'trabajar en casa'],
    ['El trabajo es para una casa', 'el trabajo ser para un casa'],
    ['Como pan', 'comer pan'],
    ['El médico compra pan', 'el médico comprar pan'],
    ['La casa limpia es alto', 'el casa limpio ser alto'],
    ['Fue a la casa', 'ir a el casa'],
    ['Fue médico', 'ser médico'],
    ['Quiero poder', 'querer poder'],
    ['Rosa habla', 'Rosa hablar'],
    ['Estas son llaves', 'este ser llave'],
    ['Es muy cara', 'ser muy caro'],
    ['Son casadas', 'ser casado'],
    ['Es alto y contento', 'ser alto y contento'],
  ])('%s', (text, expected) => {
    expect(bases(...analyze(text)).join(' ')).toBe(expected);
  });

  it('reads an order only in an exclamation, and a past form with ayer', () => {
    const points = ['imperative', 'preterite', 'present'].map((form) => ({
      key: form,
      detection: [[{ pos: ['verb', form] }]],
    }));
    const found = (text: string) => spanish.detectGrammar(analyze(text), points);
    expect(found('El hermano habla')).toEqual(['present']);
    expect(found('¡Habla!')).toEqual(['imperative']);
    expect(found('Hablamos')).toEqual(['present']);
    expect(found('Ayer hablamos')).toEqual(['preterite']);
  });

  it('drops punctuation and does not count names and digits (FR-235)', () => {
    const tiles = spanish.segment([
      mark('¿'),
      token('Rosa', 'rosa', 'noun f s'),
      token('vive', 'vivir', 'verb present 3s'),
      token('en', 'en', 'preposition'),
      token('Rosa', 'rosa', 'noun f s'),
      token('Manabí', null),
      token('12', '12', 'number'),
      mark('?'),
    ]);
    expect(tiles.map((t) => [t.base, t.counted])).toEqual([
      ['rosa', true],
      ['vivir', true],
      ['en', true],
      ['Rosa', false],
      ['Manabí', false],
      ['12', false],
    ]);
    expect(spanish.readingOf(tiles)).toBe('Rosa vive en Rosa Manabí 12');
  });

  it('finds grammar points by consecutive words (FR-236)', () => {
    const points = [
      { key: 'going-to', detection: [[{ base: 'ir', pos: ['verb', 'present'] }, { surface: 'a' }, { pos: ['verb', 'infinitive'] }]] }, // prettier-ignore
      { key: 'preterite', detection: [[{ pos: ['verb', 'preterite'] }]] },
    ];
    const voy = token('Voy', 'ir', 'verb present 1s');
    const a = token('a', 'a', 'preposition');
    const comer = token('comer', 'comer', 'verb infinitive');
    expect(spanish.detectGrammar([voy, a, comer], points)).toEqual(['going-to']);
    expect(spanish.detectGrammar([el, vino], points)).toEqual([]);
    expect(spanish.detectGrammar([token('él', 'él', 'pronoun'), vino], points)).toEqual(['preterite']); // prettier-ignore
  });
});

describe('lookups and search', () => {
  const tile = (surface: string, base = surface) => ({ surface, base, reading: surface });
  it('keys a word by itself and a phrase without its spaces (DR-02, FR-093)', () => {
    expect(spanish.wordKey({ written: 'a través de', reading: 'a través de' })).toBe(
      'es:word:a_través_de',
    );
    expect(spanish.lookupKeys([tile('Hablo', 'hablar')])).toEqual([
      'es:word:hablar',
      'es:word:hablo',
    ]);
    expect(spanish.lookupKeys([tile('12')])).toEqual([]);
    const tiles = [tile('Echo', 'echar'), tile('de'), tile('menos'), tile('casa')];
    const known = (key: string) => key === 'es:word:echar_de_menos';
    expect(spanish.phrases(tiles, known)).toEqual([{ start: 0, end: 3 }]);
  });

  it('searches without accents, case or article (FR-075)', () => {
    const cafe = word('café', 'noun', 'coffee', { gender: 'm', plural: 'cafés' });
    expect(spanish.libraryFields(cafe).terms).toEqual(['cafe', 'cafes', 'coffee']);
    expect(spanish.searchKey('El Café')).toBe('cafe');
    expect(spanish.libraryFields(item('grammar', { pattern: 'ir a' })).terms).toEqual(['ir a']);
    expect(spanish.libraryFields({ type: 'word', data: {} }).terms).toEqual([]);
  });

  it('matches a listed word by its other spellings (FR-235)', () => {
    const video = word('video', 'noun', 'video', { gender: 'm', spellings: ['vídeo'] });
    expect(spanish.wantedForms!({ written: 'video', reading: 'video' }, video.data)).toEqual([
      'video',
      'vídeo',
    ]);
  });

  it('refuses a meaning accepted twice', () => {
    const data = { ...casa.data, alsoAccepted: { meaning: ['home', 'house'] } };
    expect(spanish.itemSchemas.word!.safeParse(data).success).toBe(false);
  });
});

test('typed exercises accept a noun with and without its article', () => {
  for (let i = 0; i < 20; i++) {
    const [made] = spanish.generators.typed_answer!(casa, context);
    const payload = typedAnswerPayloadSchema.parse(made!.payload);
    const answers = payload.accept.map((a) => a.text);
    expect(answers).toEqual(payload.answerLanguage === 'target' ? ['la casa', 'casa'] : ['house']);
  }
  const [heard] = spanish.generators.dictation!(agua, context);
  expect(dictationPayloadSchema.parse(heard!.payload).accept.map((a) => a.text)).toEqual([
    'el agua',
    'agua',
  ]);
  // What the card shows and the clip says is right too.
  const [both] = spanish.generators.dictation!(estudiante, context);
  const { audio, accept } = dictationPayloadSchema.parse(both!.payload);
  for (const text of ['el/la estudiante', audio.reading, 'la estudiante', 'estudiante'])
    expect(spanish.checkAnswer(text, accept, false).result).toBe('correct');
  // So are another spelling and, for the meaning, the feminine.
  const target = (i: Item) => {
    for (;;) {
      const [made] = spanish.generators.typed_answer!(i, context);
      const payload = typedAnswerPayloadSchema.parse(made!.payload);
      if (payload.answerLanguage === 'target') return payload.accept.map((a) => a.text);
    }
  };
  expect(target(word('quizás', 'adverb', 'maybe', { spellings: ['quizá'] }))).toEqual([
    'quizás',
    'quizá',
  ]);
  expect(target(word('amigo', 'noun', 'friend', { gender: 'm', feminine: 'amiga' }))).toEqual([
    'el amigo',
    'amigo',
    'la amiga',
    'amiga',
  ]);
});

test('words that sound the same in Latin America', () => {
  for (const [a, b] of [
    ['casa', 'caza'],
    ['tubo', 'tuvo'],
    ['hola', 'ola'],
    ['halla', 'haya'],
    ['sé', 'se'],
  ])
    // prettier-ignore
    expect(soundKey(a!)).toBe(soundKey(b!));
  expect(soundKey('ano')).not.toBe(soundKey('año'));
  expect(soundKey('cena')).not.toBe(soundKey('quena'));
});

describe('numbers, prices, times and dates (FR-246)', () => {
  it.each([
    [0, 'cero'],
    [21, 'veintiuno'],
    [45, 'cuarenta y cinco'],
    [100, 'cien'],
    [101, 'ciento uno'],
    [555, 'quinientos cincuenta y cinco'],
    [1000, 'mil'],
    [1999, 'mil novecientos noventa y nueve'],
    [21_000, 'veintiún mil'],
    [31_500, 'treinta y un mil quinientos'],
    [100_000, 'cien mil'],
    [1_000_001, 'un millón uno'],
    [21_000_000, 'veintiún millones'],
  ])('%d', (n, said) => expect(readNumber(n)).toBe(said));

  it('says prices, times and dates', () => {
    expect([1, 21, 101, 1_000_000].map(readPrice)).toEqual([
      'un peso',
      'veintiún pesos',
      'ciento un pesos',
      'un millón de pesos',
    ]);
    expect(readTime(1, 0)[0]).toBe('es la una');
    expect(readTime(3, 30)[0]).toBe('son las tres y media');
    expect(readTime(12, 45)).toContain('es la una menos cuarto');
    expect(readTime(12, 45)).toContain('un cuarto para la una');
    expect(readTime(2, 59)).toContain('falta uno para las tres');
    expect(readDate(5, 1)).toEqual(['el primero de mayo', 'el uno de mayo']);
    expect(readDate(9, 3)).toEqual(['el tres de septiembre', 'el tres de setiembre']);
  });

  it('accepts what a learner may answer', () => {
    const mode = spanish.practiceModes!.find((m) => m.id === 'numbers-time')!;
    /** Every question of many sessions, by what it asks or says. */
    const asked = new Map<string, Parameters<typeof spanish.checkAnswer>[1]>();
    for (let i = 0; i < 1000; i++) {
      for (const { type, payload } of mode.generate(10).exercises) {
        const heard = type === 'dictation' && dictationPayloadSchema.parse(payload);
        const typed = heard || typedAnswerPayloadSchema.parse(payload);
        asked.set(heard ? heard.audio.text : typed.prompt, typed.accept);
      }
    }
    const check = (key: RegExp, answer: (m: RegExpExecArray) => string) => {
      const matching = [...asked].flatMap(([text, accept]) => {
        const m = key.exec(text);
        return m ? [{ m, accept }] : [];
      });
      expect(matching.length).toBeGreaterThan(0);
      for (const { m, accept } of matching)
        expect([m[0], answer(m), spanish.checkAnswer(answer(m), accept, false).result]).toEqual([
          m[0],
          answer(m),
          'correct',
        ]);
    };
    check(/^son (las \S+ y media)$/, (m) => m[1]!);
    check(/^son las (\S+ y cuarto)$/, (m) => m[1]!);
    check(/^el (\S+ de agosto)$/, (m) => m[1]!);
    check(/^What time is it\? 3:45/, () => 'cuarto para las cuatro');
    check(/^What time is it\? 3:45/, () => 'son las tres cuarenta y cinco');
    const tens = ['diez', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta'];
    check(new RegExp(`^(${tens.join('|')}) pesos$`), (m) => `${tens.indexOf(m[1]!) + 1}0 pesos`);
  });

  it('makes a session of valid questions whose answers are accepted', () => {
    const mode = spanish.practiceModes!.find((m) => m.id === 'numbers-time')!;
    for (let round = 0; round < 20; round++) {
      const { exercises, cards } = mode.generate(10);
      expect(exercises).toHaveLength(10);
      expect(cards.length).toBeLessThanOrEqual(3);
      for (const { type, payload } of exercises) {
        const schema = type === 'dictation' ? dictationPayloadSchema : typedAnswerPayloadSchema;
        const { accept } = schema.parse(payload);
        for (const a of accept)
          expect(spanish.checkAnswer(a.text, accept, false).result).toBe('correct');
      }
    }
  });
});

/** The rule of each question of many sessions on the example verbs, by verb and prompt. */
function everything(mode: PracticeMode, id: string) {
  const rules = new Map<string, string>();
  for (let round = 0; round < 60; round++)
    for (const { payload } of mode.generate(10, { options: [{ id, learned: true }], items: [] })
      .exercises) {
      const { word: verb, prompt, rule } = conjugatePayloadSchema.parse(payload);
      rules.set(`${verb}, ${prompt}`, rule!);
    }
  return rules;
}

describe('conjugation practice (FR-249)', () => {
  const mode = spanish.practiceModes!.find((m) => m.id === 'conjugation')!;
  it('asks the picked tenses and shows tables only for those not learned', () => {
    const { exercises, cards } = mode.generate(10, {
      options: [
        { id: 'present', learned: true },
        { id: 'gerund', learned: false },
      ],
      items: [
        { item: hablar, learned: true },
        { item: casa, learned: true },
        { item: word('llover', 'verb', 'to rain'), learned: true },
        { item: word('levantarse', 'verb', 'to get up'), learned: false },
      ],
    });
    expect(cards.map((c) => c.term)).toEqual(['Gerund (-ando, -iendo)']);
    expect(cards[0]!.formation).toContainEqual({
      wordType: '-er verb',
      form: '-er → -iendo',
      example: 'comer: comiendo',
    });
    const payloads = exercises.map((e) => conjugatePayloadSchema.parse(e.payload));
    expect(new Set(payloads.map((p) => p.prompt.split(':')[0]))).toEqual(
      new Set(['Present', 'Gerund (-ando, -iendo)']),
    );
    expect(payloads.map((p) => p.word)).not.toContain('llover');
    expect(payloads.filter((p) => p.word === 'hablar').every((p) => !p.meaning)).toBe(true);
  });

  it('says who an order is given to, never asks for one to be able, and names irregular forms', () => {
    const cards = mode.generate(10, { options: [{ id: 'imperative', learned: false }], items: [] });
    expect(cards.cards[0]!.meaning).toBe('tú, usted, nosotros, ustedes');
    const rules = everything(mode, 'imperative');
    expect([...rules.keys()].some((k) => k.startsWith('poder'))).toBe(false);
    expect(rules.get('tener, Command: usted')).toBe('irregular: -er → -ga');
    expect(rules.get('hablar, Command: usted')).toBe('-ar verb: -ar → -e');
    expect(everything(mode, 'gerund').get('poder, Gerund (-ando, -iendo)')).toMatch(/^irregular/);
  });

  it('never drills vosotros, and writes the pronoun of a reflexive verb', () => {
    const items = [{ item: word('levantarse', 'verb', 'to get up'), learned: true }];
    const seen = new Map<string, string[]>();
    // The exercises are drawn at random: go on until each form checked below has come up.
    const wanted = ['Present: yo', 'Gerund (-ando, -iendo)', 'Imperfect subjunctive: nosotros'];
    const missing = () => wanted.some((prompt) => !seen.has(prompt));
    for (let round = 0; round < 150 || (missing() && round < 5000); round++) {
      const options = mode.options!.map((o) => ({ id: o.id, learned: true }));
      for (const { payload } of mode.generate(10, { options, items }).exercises) {
        const { word: verb, prompt } = conjugatePayloadSchema.parse(payload);
        const { accept } = answerCheckPayloadSchema.loose().parse(payload);
        expect(prompt).not.toContain('vosotros');
        if (verb === 'levantarse')
          seen.set(
            prompt,
            accept.map((a) => a.text),
          );
      }
    }
    expect([...seen.keys()].some((p) => p.startsWith('Command'))).toBe(false);
    expect(seen.get('Present: yo')).toEqual(['me levanto', 'yo me levanto']);
    expect(seen.get('Gerund (-ando, -iendo)')).toEqual(['levantándose', 'levantando']);
    expect(seen.get('Imperfect subjunctive: nosotros')).toContain('nos levantásemos');
  });
});

describe('exampleSentences (FR-235, #526)', () => {
  const rules = spanish.exampleSentences!;
  const verb = (surface: string, ...pos: string[]) => ({
    surface,
    pos: ['verb', ...pos],
    baseForm: 'tener',
    conjugationType: null,
    conjugationForm: null,
    reading: null,
  });

  it('counts words, not letters', () => {
    expect(rules.lengthOf('¿Dónde está la casa de 3 pisos?')).toBe(7);
  });

  it('leaves out the forms of one region', () => {
    expect(rules.suits('Tienes razón.', [verb('Tienes', 'present', '2s')])).toBe(true);
    expect(rules.suits('Tenéis razón.', [verb('Tenéis', 'present', '2p')])).toBe(false);
    expect(rules.suits('Tenés razón.', [verb('Tenés', 'present', '2s', 'vos')])).toBe(false);
    expect(rules.suits('Es vuestra casa.', [])).toBe(false);
    expect(rules.suits('Vosotros no.', [])).toBe(false);
    expect(rules.suits('Los osos y la voz.', [])).toBe(true);
  });
});

it('gives ella and una as the words a learner knows', () => {
  const token = (surface: string, baseForm: string, tag: string) => ({
    surface,
    pos: [tag],
    baseForm,
    conjugationType: null,
    conjugationForm: null,
    reading: null,
  });
  const tiles = spanish.segment([
    token('Ellas', 'ellos', 'pronoun'),
    token('una', 'una', 'determiner'),
    token('una', 'unir', 'verb'),
  ]);
  expect(tiles.map((t) => t.base)).toEqual(['ella', 'un', 'unir']);
});
