import {
  choicePayloadSchema,
  conjugatePayloadSchema,
  dictationPayloadSchema,
  pickPartPayloadSchema,
  typedAnswerPayloadSchema,
} from '@manabi/core';
import type { AnalyzerToken, AnswerText, GeneratorContext, Item, PracticeMode } from '@manabi/core';
import { GROUPS } from './alphabet';
import { russian } from './index';
import { russian as onServer } from './server';
import { CURSIVE_STROKES } from './cursiveStrokes';
import { PRINT_STROKES } from './strokes';
import type { WordData } from './index';
import { counted, readDate, readNumber, readPrice, readTime } from './numbers';
import { READINGS } from './readings.fixture';
import { stressed, withoutStress } from './stress';
import { soundKey } from './words';

// #564: the Russian plugin (FR-240, FR-241).

let id = 0;
const item = (type: string, data: Record<string, unknown>): Item => ({
  id: ++id,
  courseId: 1,
  key: `ru:${type}:${String(data.written ?? data.pattern)}`,
  type,
  levelCode: 'A1',
  data,
  overrides: {},
  source: null,
  datasetVersion: null,
  archivedAt: null,
});
type Sense = WordData['senses'][number];
/** A word from its form with stress: го́род. */
const word = (
  form: string,
  tag: Sense['partsOfSpeech'][number],
  meaning: string,
  more: Partial<WordData> & { all?: string } = {},
) => {
  const { all, ...rest } = more;
  return item('word', {
    written: withoutStress(form),
    ...(withoutStress(form) !== form && { stressed: form }),
    ...(all && { forms: all.split(' ').map((f) => (f === '-' ? '' : f)) }),
    senses: [{ partsOfSpeech: [tag], meanings: [meaning] }],
    ...rest,
  });
};

const city = word('го́род', 'noun', 'city', {
  gender: 'm',
  all: 'го́род го́рода го́роду го́род го́родом го́роде города́ городо́в города́м города́ города́ми города́х',
});
const book = word('кни́га', 'noun', 'book', {
  gender: 'f',
  all: 'кни́га кни́ги кни́ге кни́гу кни́гой кни́ге кни́ги книг кни́гам кни́ги кни́гами кни́гах',
});
const glasses = word('очки́', 'noun', 'glasses', {
  pluralOnly: true,
  all: '- - - - - - очки́ очко́в очка́м очки́ очка́ми очка́х',
});
const receive = word('получа́ть', 'verb', 'to receive', {
  aspect: 'imperfective',
  partners: ['получи́ть'],
  all: 'получа́ю получа́ешь получа́ет получа́ем получа́ете получа́ют получа́л получа́ла получа́ло получа́ли получа́й получа́йте',
});
const go = word('е́хать', 'verb', 'to go (by transport)', { aspect: 'imperfective' });
const taught = [city, book, glasses, receive, go, word('дом', 'noun', 'house', { gender: 'm' })];
const context: GeneratorContext = { sectionLevel: 'A1', taughtItems: taught, sentences: [] };

test('no character study; stress marks as annotations; the alphabet as keys (FR-241)', () => {
  expect(russian.features).toEqual({
    characterStudy: false,
    strokeDrawing: false,
    letterTracing: true,
    readingAnnotations: true,
    inputConversion: false,
  });
  expect(russian.inputKeys).toHaveLength(33);
  expect(russian.convertInput('дом', 'target')).toBe('дом');
});

describe('stress', () => {
  const marked = (surface: string, reading: string, mode: 'always' | 'unlearned' | 'never') => {
    const marks = russian.annotate([{ surface: 'и', base: 'и', reading: 'и' }, { surface, base: surface, reading }], [], mode); // prettier-ignore
    let text = `и${surface}`;
    for (const { start, end, kind, value } of [...marks].reverse()) {
      expect([end - start, kind]).toEqual([1, 'mark']);
      text = text.slice(0, end) + value + text.slice(end);
    }
    return text.slice(1).normalize('NFC');
  };
  it('puts the marks of the reading on the text, and the dots of ё (FR-140)', () => {
    expect(marked('Говорит', 'Говори́т', 'always')).toBe('Говори́т');
    expect(marked('Все', 'Всё', 'unlearned')).toBe('Всё');
    expect(marked('трехэтажный', 'трёхэта́жный', 'always')).toBe('трёхэта́жный');
    expect(marked('Говорит', 'Говори́т', 'never')).toBe('Говорит');
    expect(marked('город', 'что-то ино́е', 'always')).toBe('город');
  });
  it('keeps the capitals of the text', () => {
    expect(stressed('МОСКВА', 'москва́')).toBe('МОСКВА́');
    expect(stressed('Еще', 'ещё')).toBe('Ещё');
    expect(stressed('дом', null)).toBe('дом');
    expect(stressed('дом', 'до́мик')).toBe('дом');
  });
});

describe('cards', () => {
  const card = (i: Item) => {
    const { term, reading, meaning, spoken } = russian.teachingCard(i, 'A1');
    return [term, reading, meaning, spoken];
  };
  it('shows the stress, and what cannot be guessed from the word', () => {
    expect(card(city)).toEqual(['го́род', 'plural: города́', 'city', 'город']);
    expect(card(book)).toEqual(['кни́га', null, 'book', 'книга']);
    expect(card(glasses)[1]).toBe('plural only');
    expect(card(receive)[1]).toBe('imperfective; perfective: получи́ть; я получа́ю, ты получа́ешь');
    expect(card(word('ночь', 'noun', 'night', { gender: 'f' }))[1]).toBe('feminine');
    expect(card(word('па́па', 'noun', 'dad', { gender: 'm' }))[1]).toBe('masculine');
    expect(card(word('метро́', 'noun', 'subway', { gender: 'n', indeclinable: true }))[1]).toBe(
      'never changes',
    );
    const good = 'хоро́ший хоро́шая хоро́шее хоро́шие хоро́ш хороша́ хорошо́ хороши́ лу́чше';
    expect(card(word('хоро́ший', 'adjective', 'good', { all: good }))[1]).toBe('comparative: лу́чше');
    const rain = word('хвата́ть', 'verb', 'to be enough', { aspect: 'both', all: '- - хвата́ет' });
    expect(card(rain)[1]).toBe('imperfective and perfective; он хвата́ет');
  });
  it.each([
    ['окно́', 'n', 'о́кна', 'plural: о́кна'],
    ['стол', 'm', 'столы́', 'plural: столы́'],
    ['ме́сяц', 'm', 'ме́сяцы', null],
    ['учи́лище', 'n', 'учи́лища', null],
    ['зада́ние', 'n', 'зада́ния', null],
    ['друг', 'm', 'друзья́', 'plural: друзья́'],
  ] as const)('the plural of %s', (form, gender, plural, shown) => {
    const all = `${form} - - - - - ${plural}`;
    expect(card(word(form, 'noun', 'x', { gender, all }))[1]).toBe(shown);
  });
  it('shows a few meanings of each sense', () => {
    const senses: Sense[] = [
      { partsOfSpeech: ['noun'], meanings: ['a', 'b', 'c', 'd'] },
      { partsOfSpeech: ['noun'], meanings: ['e', 'f', 'g'] },
    ];
    expect(card(item('word', { written: 'мир', senses }))[2]).toBe('a, b, c; e, f');
  });
  it('shows a grammar point by its pattern, and invalid data by its key', () => {
    expect(card(item('grammar', { pattern: 'у меня есть', meaning: 'I have' }))).toEqual([
      'у меня есть',
      null,
      'I have',
      '',
    ]);
    expect(card(item('word', { written: 'дом' }))[0]).toBe('ru:word:дом');
  });
  it('gives words a clip with the stress, and grammar points none (FR-130)', () => {
    expect(russian.itemReading(city)).toBe('го́род');
    expect(russian.itemReading(item('grammar', { pattern: 'x' }))).toBeNull();
    expect(russian.readingOf([{ surface: 'Я', base: 'я', reading: 'Я' }, { surface: 'иду', base: 'идти', reading: 'иду́' }])).toBe('Я иду́'); // prettier-ignore
  });
});

describe('answers', () => {
  const ru = (text: string): AnswerText => ({ text, tiles: [{ surface: text, base: text, reading: text }] }); // prettier-ignore
  const en = (text: string): AnswerText => ({ text, tiles: [] });
  const check = (given: string, ...accept: AnswerText[]) =>
    russian.checkAnswer(given, accept, false).result;

  it('ignores stress marks, case, punctuation, and е for ё', () => {
    expect(check('Еще', ru('ещё'))).toBe('correct');
    expect(check('говорит!', ru('говори́т'))).toBe('correct');
    expect(check('как то', ru('ка́к-то'))).toBe('correct');
  });
  it('is wrong for another form, and for и in place of й', () => {
    expect(check('книга', ru('кни́гу'))).toBe('wrong');
    expect(check('мои', ru('мой'))).toBe('wrong');
    expect(check('', ru('дом'))).toBe('wrong');
  });
  it('takes a meaning without its note, its “to” or an exact spelling', () => {
    expect(check('to go', en('to go (by transport)'))).toBe('correct');
    expect(check('go by transport', en('to go (by transport)'))).toBe('correct');
    expect(check('the city', en('city'))).toBe('correct');
    expect(check('recieve', en('to receive'))).toBe('near-miss');
    expect(check('receve', en('to receive'))).toBe('near-miss');
    expect(check('cat', en('car'))).toBe('wrong');
  });
  it('normalizes by the language the exercise accepts', () => {
    const exercise = (accept: AnswerText[]) => ({
      type: 'typed_answer',
      payload: { prompt: 'x', answerLanguage: 'base', accept },
    });
    expect(russian.normalizeAnswer('The  City.', { exercise: exercise([en('city')]) })).toBe('city'); // prettier-ignore
    expect(russian.normalizeAnswer('Ёлка', { exercise: exercise([ru('ёлка')]) })).toBe('елка');
  });
});

describe('sentences', () => {
  /** Reads a sentence as the lexicon does. */
  // As in the analyzer, a phrase of the dictionary is one token: во время.
  const phrases = Object.keys(READINGS).filter((w) => w.includes(' '));
  const PARTS = new RegExp([...phrases, '[\\p{L}-]+|\\d+|[^\\s\\p{L}\\d]'].join('|'), 'giu');
  const analyze = (text: string): AnalyzerToken[] =>
    (text.match(PARTS) ?? []).map((surface) => {
      const nothing = { surface, conjugationType: null, conjugationForm: null, reading: null };
      if (/\d/.test(surface)) return { ...nothing, baseForm: null, pos: ['number'] };
      if (!/\p{L}/u.test(surface)) return { ...nothing, baseForm: null, pos: ['punctuation'] };
      const readings = READINGS[surface.toLowerCase()]?.split('|').map((r) => {
        const [tags, baseForm, reading] = r.split('/');
        return { pos: tags!.split(' '), baseForm: baseForm!, ...(reading && { reading }) };
      });
      if (!readings) return { ...nothing, baseForm: null, pos: [] };
      const [first, ...others] = readings;
      return { ...nothing, ...first!, ...(others.length > 0 && { others }) };
    });
  const read = (text: string) => russian.segment(analyze(text));

  // The sentences without their marks (and with все for всё) have to get them back.
  it.each([
    'Мой за́мок ста́рый.',
    'В двух дома́х.',
    'Че́рез два часа́ мы е́дем домо́й.',
    'Я уже́ до́ма.',
    'Че́рез пять лет.',
    'Две ста́рые кни́ги.',
    'Он всё зна́ет.',
    'Всё хорошо́!',
    'Все э́то зна́ют.',
    'Де́ти игра́ют в саду́.',
    'Мне на́до бы́ло идти́.',
    'Он говори́т надо мной.',
    'Том зна́ет То́ма.',
    'Э́то его́ кни́га.',
    'Я зна́ю его́.',
    'Не ходи́те в лес.',
    'У меня́ бы́ли пробле́мы.',
    'Челове́к стои́т на мосту́.',
    'Ско́лько сто́ит э́тот дом?',
    'Она́ мо́жет чита́ть.',
    'Я хочу́ есть.',
    'Здесь есть кни́ги.',
    'Я не купи́ла хле́ба.',
    'Вы лю́бите чай?',
    'Мэ́ри рад я.',
    'Мно́го книг на столе́.',
    'В э́том году́ пришла́ весна́.',
    'Э́то окно́ но́вое.',
    'Кни́га бра́та лежа́ла там.',
    'Здесь нет мы́ла.',
    'Три сестры́.',
    'Ча́шка горя́чей воды́.',
    'Сего́дня второ́е апре́ля.',
    'На́ши сёстры до́ма.',
    'Э́то дом учи́теля.',
    'Семь часо́в ве́чера.',
    'Здесь мно́го сне́га.',
    'Весы́ в магази́не не рабо́тали.',
    'Трениро́вку перенесли́ с утра́ на ве́чер.',
    'С са́мого утра́ начался́ дождь.',
    'Сейча́с семь часо́в утра́.',
    'По утра́м он бе́гает.',
    'Температу́ра упа́ла ни́же нуля́.',
    'Коменда́нт общежи́тия забра́л ключи́.',
    'Мы здо́рово отдохну́ли.',
    'В на́шем купе́ три челове́ка.',
    'Круго́м был лес.',
    'На корме́ виси́т флаг.',
    'Наряду́ с му́зыкой он лю́бит жи́вопись.',
    'Доро́га хоро́шая.',
    'Э́та кни́га мне о́чень дорога́.',
    'Тури́сты пошли́ вглубь ле́са.',
    'Мы жда́ли часа́ два.',
    'Я жил там го́да три.',
    'Вдали́ показа́лся бе́рег.',
    'Во вре́мя войны́ го́род был бе́ден.',
    'В результа́те войны́ го́род бе́ден.',
    'Э́то бы́ло в преде́лах страны́.',
    'Э́то стоя́щий у окна́ стол.',
    'Приходи́ к утру́.',
    'До́брого у́тра!',
  ])('%s', (sentence) => {
    const text = withoutStress(sentence).replace(/ё/g, 'е');
    const [got, want] = [
      read(text)
        .map((t) => t.reading)
        .join(' '),
      sentence.replace(/[.?!]/g, ''),
    ];
    expect(got).toBe(want);
  });

  it.each([
    ['Через два часа мы едем домой.', 'через два час мы ехать домой'],
    ['Через пять лет.', 'через пять год'],
    ['Не ходите в лес.', 'не ходить в лес'],
    ['Человек стоит на мосту.', 'человек стоять на мост'],
    ['Он говорит надо мной.', 'он говорить над я'],
    ['Это его книга.', 'это его книга'],
    ['Я хочу есть.', 'я хотеть есть'],
    ['Здесь есть книги.', 'здесь быть книга'],
    ['Том знает Тома.', 'Том знать Том'],
    ['Мне надо было идти.', 'я надо быть идти'],
    ['Извините, где часы?', 'извините где часы'],
    ['Это яблоко.', 'это яблоко'],
    ['Пришли три друга.', 'прийти три друг'],
    ['Что на второе?', 'что на второе'],
    ['Сегодня второе апреля.', 'сегодня второй апрель'],
    ['Это новое окно.', 'это новый окно'],
    ['Лучшие кафе находятся здесь.', 'лучший кафе находиться здесь'],
    ['Всего самого лучшего!', 'весь самый лучший'],
    ['После дождя воздух хорошо пахнет.', 'после дождь воздух хорошо пахнуть'],
    ['Остальные придут позже.', 'остальной прийти поздно'],
    ['В углу стоит стол.', 'в угол стоять стол'],
    ['Сколько стоит дом?', 'сколько стоить дом'],
    ['Стоит купить эту машину.', 'стоить купить этот машина'],
    ['Билет стоит сто рублей.', 'билет стоить сто рубль'],
    ['Благодаря врачу я здоров.', 'благодаря врач я здоровый'],
    ['Корабль лежит на дне.', 'корабль лежать на дно'],
    ['Правила следует соблюдать.', 'правило следовать соблюдать'],
    ['Цветы красивые.', 'цветок красивый'],
    ['Танцующая женщина — моя тётя.', 'танцевать женщина мой тётя'],
    ['Следующий поезд в пять.', 'следующий поезд в пять'],
    ['Он зубрил правила.', 'он зубрить правило'],
    ['Открытие нового салона.', 'открытие новый салон'],
    ['Пожалуй, ты прав.', 'пожалуй ты правый'],
    ['Тропа ведёт к пещере.', 'тропа вести к пещера'],
    ['Здесь запрет на курение.', 'здесь запрет на курение'],
    ['Нашли деньги.', 'найти деньги'],
    ['Многие так думают.', 'многие так думать'],
    ['Репетиция хора начинается.', 'репетиция хор начинаться'],
    ['У него большие достижения.', 'у он большой достижение'],
    ['Дети бегом побежали к реке.', 'дети бегом побежать к река'],
    ['Эта любимая всеми песня.', 'этот любимый все песня'],
    ['В саду цветут яблони.', 'в сад цвести яблоня'],
    ['Он был убит.', 'он быть убить'],
    ['Нужно несколько минут.', 'нужно несколько минута'],
    ['Учитель начал урок.', 'учитель начать урок'],
    ['Это окно новое.', 'этот окно новый'],
  ])('finds the base words of %s', (text, bases) => {
    expect(
      read(text)
        .map((t) => t.base)
        .join(' '),
    ).toBe(bases);
  });

  it('does not count names, unknown words with a capital, and digits (FR-235)', () => {
    const tiles = read('Кен знает 12 книг, и Анна знает.');
    expect(tiles.filter((t) => !t.counted).map((t) => t.surface)).toEqual(['Кен', '12', 'Анна']);
  });

  it('finds grammar points by the case that was chosen (FR-236)', () => {
    const points = [
      { key: 'from', detection: [[{ base: 'через' }, { pos: ['number', 'accusative'] }]] },
      { key: 'in', detection: [[{ base: 'в' }, { pos: ['noun', 'locative'] }]] },
    ];
    expect(russian.detectGrammar(analyze('Дети играют в саду.'), points)).toEqual(['in']);
    expect(russian.detectGrammar(analyze('Через два часа.'), points)).toEqual(['from']);
    expect(russian.segment([])).toEqual([]);
  });

  it('takes short sentences in Cyrillic only (FR-235)', () => {
    const { lengthOf, suits } = russian.exampleSentences!;
    expect(lengthOf('Кто-то пришёл, да?')).toBe(4);
    expect(suits('У меня карта VISA.', [])).toBe(false);
    expect(suits('Дети играют.', [])).toBe(true);
  });
});

describe('looking up', () => {
  const tile = (surface: string, base: string) => ({ surface, base, reading: surface });
  it('keys a word by itself and a phrase without its spaces (DR-02, FR-093)', () => {
    expect(russian.wordKey({ written: 'потому что', reading: '' })).toBe('ru:word:потому_что');
    expect(russian.lookupKeys([tile('Книгу', 'книга')])).toEqual([
      'ru:word:книга',
      'ru:word:книгу',
    ]);
    expect(russian.lookupKeys([tile('имел', 'иметь'), tile('место', 'место')])).toContain(
      'ru:word:иметь_место',
    );
    expect(russian.lookupKeys([tile('Медленно', 'медленный')])[0]).toBe('ru:word:медленно');
    expect(russian.lookupKeys([tile('12', '12')])).toEqual([]);
  });
  it('finds a word by any form, with or without marks (FR-075)', () => {
    const { terms } = russian.libraryFields(receive);
    for (const text of ['получает', 'Получа́ла', 'получить', 'to receive'])
      expect(terms).toContain(russian.searchKey(text));
    expect(russian.libraryFields(item('grammar', { pattern: 'ещё', meaning: 'still' })).terms).toEqual(['еще', 'still']); // prettier-ignore
    expect(russian.libraryFields({ type: 'word', data: {} }).terms).toEqual([]);
  });
  it('looks for an adverb or a comparative as a word of its own first (FR-235)', () => {
    const forms = (surface: string, base: string) =>
      russian.tileForms!({ surface, base, reading: surface });
    expect(forms('Медленно', 'медленный')).toEqual(['медленно', 'медленный']);
    expect(forms('лучше', 'хорошо')).toEqual(['лучше', 'хорошо']);
    expect(forms('экономически', 'экономический')).toEqual(['экономически', 'экономический']);
    expect(forms('главное', 'главный')).toEqual(['главный']);
    expect(forms('окне', 'окно')).toEqual(['окно']);
  });

  it('matches a listed word by its other spellings (FR-235)', () => {
    const zero = word('ноль', 'number', 'zero', { spellings: ['нуль'] });
    expect(russian.wantedForms!({ written: 'ноль', reading: '' }, zero.data)).toEqual(['ноль', 'нуль']); // prettier-ignore
  });
  it('refuses another word as its stressed form, and a meaning accepted twice', () => {
    const { data } = city;
    const schema = russian.itemSchemas.word!;
    expect(schema.safeParse(data).success).toBe(true);
    expect(schema.safeParse({ ...data, stressed: 'го́рода' }).success).toBe(false);
    expect(schema.safeParse({ ...data, alsoAccepted: { meaning: ['The city'] } }).success).toBe(false); // prettier-ignore
  });
});

test('exercises show the stress and accept the other verb of a pair', () => {
  const prompts = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const [exercise] = russian.generators.typed_answer!(receive, context);
    const { prompt, accept } = typedAnswerPayloadSchema.parse(exercise!.payload);
    prompts.add(prompt);
    if (accept[0]!.tiles.length > 0)
      expect(accept.map((a) => a.text)).toEqual(['получа́ть', 'получи́ть']);
  }
  expect([...prompts].sort()).toEqual([
    'What does получа́ть mean?',
    'Which word means “to receive”?',
  ]);
});

test('a blank for the word as texts write it has the clip of the word (FR-130)', () => {
  const tiles = [
    { surface: 'Это', base: 'это', reading: 'Э́то' },
    { surface: 'книга', base: 'книга', reading: 'кни́га', itemId: book.id },
  ];
  const sentence = { id: 5, text: 'Это книга.', tokens: tiles, translation: 'It is a book.', grammar: [] }; // prettier-ignore
  const [blank] = russian.generators.fill_blank!(book, { ...context, sentences: [sentence] });
  expect(blank).toMatchObject({
    payload: { accept: [{ text: 'книга' }], prompt: 'It is a book.' },
    answerClip: { type: 'item', id: book.id },
  });
  expect(russian.answerClip!({ ...blank! }, context)).toEqual({ type: 'item', id: book.id });
});

test('words that sound the same', () => {
  expect(soundKey('код')).toBe(soundKey('кот'));
  expect(soundKey('учи́ться')).toBe(soundKey('учи́тся'));
  expect(soundKey('компа́ния')).toBe(soundKey('кампа́ния'));
  expect(soundKey('кот')).not.toBe(soundKey('кит'));
  expect(soundKey('за́мок')).not.toBe(soundKey('замо́к'));
});

describe('numbers (FR-246)', () => {
  it('says numbers', () => {
    expect(
      [0, 1, 12, 21, 40, 100, 219, 1000, 2002, 21_005, 115_000].map((n) => readNumber(n)),
    ).toEqual([
      'ноль',
      'оди́н',
      'двена́дцать',
      'два́дцать оди́н',
      'со́рок',
      'сто',
      'две́сти девятна́дцать',
      'ты́сяча',
      'две ты́сячи два',
      'два́дцать одна́ ты́сяча пять',
      'сто пятна́дцать ты́сяч', // prettier-ignore
    ]);
    expect([1, 2, 5, 11, 21, 24, 112].map((n) => counted(n, ['a', 'b', 'c'])).join('')).toBe('abccabc'); // prettier-ignore
  });
  it('says prices, times and dates', () => {
    expect(readPrice(33)).toBe('три́дцать три рубля́');
    expect(readTime(1, 0)[0]).toBe('час');
    expect(readTime(3, 21)[0]).toBe('три часа́ два́дцать одна́ мину́та');
    expect(readTime(12, 30)).toContain('полови́на пе́рвого');
    expect(readTime(2, 30)).toContain('полтре́тьего');
    expect(readTime(5, 45)).toContain('без че́тверти шесть');
    expect(readDate(5, 9)).toBe('девя́тое ма́я');
    expect(readDate(1, 31)).toBe('три́дцать пе́рвое января́');
    expect(readDate(6, 30)).toBe('тридца́тое ию́ня');
  });
  it('makes a session of valid questions whose answers are accepted', () => {
    const mode = russian.practiceModes!.find((m) => m.id === 'numbers-time')!;
    for (let round = 0; round < 20; round++) {
      const { exercises, cards } = mode.generate(10);
      expect(exercises).toHaveLength(10);
      expect(cards.length).toBeLessThanOrEqual(3);
      for (const { type, payload } of exercises) {
        const schema = type === 'dictation' ? dictationPayloadSchema : typedAnswerPayloadSchema;
        const { accept } = schema.parse(payload);
        for (const a of accept)
          expect(russian.checkAnswer(a.text, accept, false).result).toBe('correct');
      }
    }
  });
});

test('the alphabet mode covers all 33 letters with one right option each', () => {
  expect(GROUPS.flatMap((g) => g.letters)).toHaveLength(33);
  const mode = russian.practiceModes!.find((m) => m.id === 'alphabet')!;
  for (let round = 0; round < 20; round++) {
    const { exercises, cards } = mode.generate(10);
    expect(cards).toHaveLength(4);
    for (const { payload } of exercises.filter((e) => e.type === 'choice')) {
      const { options } = choicePayloadSchema.parse(payload);
      expect(new Set(options.map((o) => o.text)).size).toBe(4);
    }
  }
});

test('the alphabet mode asks to trace letters, each at most once a session (FR-273)', () => {
  const mode = russian.practiceModes!.find((m) => m.id === 'alphabet')!;
  for (let round = 0; round < 20; round++) {
    const traces = mode.generate(40).exercises.filter((e) => e.type === 'stroke_trace');
    expect(traces).toHaveLength(10);
    for (const { payload } of traces) {
      const { itemKey, character } = payload as { itemKey: string; character: string };
      expect(itemKey).toBe(`ru:letter:${character}`);
      expect(PRINT_STROKES).toHaveProperty([itemKey]);
    }
    const keys = traces.map((e) => (e.payload as { itemKey: string }).itemKey);
    expect(new Set(keys).size).toBe(keys.length);
  }
});

test('the cursive mode only asks to trace cursive letters, each at most once a session (FR-273)', () => {
  const mode = russian.practiceModes!.find((m) => m.id === 'cursive')!;
  for (let round = 0; round < 20; round++) {
    const { exercises, cards } = mode.generate(40);
    expect(cards).toEqual([]);
    expect(exercises).toHaveLength(40);
    for (const { type, payload } of exercises) {
      expect(type).toBe('stroke_trace');
      const { itemKey, character } = payload as { itemKey: string; character: string };
      expect(itemKey).toBe(`ru:cursive:${character}`);
      expect(CURSIVE_STROKES).toHaveProperty([itemKey]);
    }
    const keys = exercises.map((e) => (e.payload as { itemKey: string }).itemKey);
    expect(new Set(keys).size).toBe(keys.length);
  }
  // Past 66 a second shuffle starts, so every letter comes once before any comes twice.
  const long = mode.generate(70).exercises.map((e) => (e.payload as { itemKey: string }).itemKey);
  expect(long).toHaveLength(70);
  expect(new Set(long.slice(0, 66)).size).toBe(66);
});

test("only the server plugin carries the letters' stroke paths (FR-273)", () => {
  expect(russian.strokes).toBeUndefined();
  expect(onServer.strokes).toEqual({ ...PRINT_STROKES, ...CURSIVE_STROKES });
});

describe('word emphasis (FR-266)', () => {
  const mode = russian.practiceModes!.find((m) => m.id === 'emphasis')!;
  const milk = word('молоко́', 'noun', 'milk');
  const session = (items: Item[]) =>
    mode
      .generate(mode.exercises!, {
        options: [],
        items: items.map((i) => ({ item: i, learned: true })),
      })
      .exercises.map((e) => ({ ...e, payload: pickPartPayloadSchema.parse(e.payload) }));
  const right = (form: string) => {
    const [exercise] = session([word(form, 'noun', 'x')]);
    const { parts, correct } = exercise!.payload;
    return correct.map((at) => parts.map((p, i) => (i === at ? `[${p.text}]` : p.text)).join(''));
  };

  it('makes every vowel, and nothing else, a part to pick', () => {
    const [{ payload, answerClip }] = session([milk]) as [ReturnType<typeof session>[number]];
    expect(payload.parts.map((p) => p.text)).toEqual(['м', 'о', 'л', 'о', 'к', 'о']);
    expect(payload.parts.filter((p) => p.pick).map((p) => p.text)).toEqual(['о', 'о', 'о']);
    expect(payload).toMatchObject({ meaning: 'milk', answer: { text: 'молоко́' } });
    expect(answerClip).toEqual({ type: 'item', id: milk.id });
    // The answer line shows the tiles, then what is left of the text: no second mark.
    expect(payload.answer.tiles[0]).toMatchObject({ surface: 'молоко́', base: 'молоко' });
    // Nothing the learner sees before answering has the mark.
    expect(JSON.stringify([payload.prompt, payload.parts])).not.toContain('\u0301');
  });

  it('knows which of two equal vowels is stressed', () => {
    expect(right('молоко́')).toEqual(['молок[о]']);
    expect(right('хорошо́')).toEqual(['хорош[о]']);
    expect(right('о́блако')).toEqual(['[о]блако']);
    expect(right('Аме́рика')).toEqual(['Ам[е]рика']);
    expect(right('музе́й')).toEqual(['муз[е]й']);
  });

  it('takes either stress of a word that has two, and shows both', () => {
    expect(right('творо́г')).toEqual(['тв[о]рог', 'твор[о]г']);
    const [exercise] = session([word('ина́че', 'adverb', 'otherwise')]);
    expect(exercise!.payload.answer.text).toBe('ина́че or и́наче');
  });

  it('leaves out one vowel, ё, phrases, two stresses, and what is no word', () => {
    const point = item('grammar', { pattern: 'у меня́ есть' });
    const none = ['дом', 'дочь', 'ребёнок', 'в це́лом', 'ко́е-что́'];
    expect(session([...none.map((w) => word(w, 'noun', 'x')), point])).toEqual([]);
    expect(mode.generate(15).exercises).toEqual([]);
  });

  it('asks 15 different words, or as many as there are', () => {
    const words = Array.from({ length: 20 }, (_, i) => word('молоко́', 'noun', `milk ${i}`));
    const meanings = session(words).map((e) => e.payload.meaning);
    expect(new Set(meanings).size).toBe(15);
    expect(session(words.slice(0, 3))).toHaveLength(3);
  });
});

describe('forms practice (FR-249)', () => {
  const modeOf = (name: string): PracticeMode => russian.practiceModes!.find((m) => m.id === name)!;
  const session = (mode: PracticeMode, ids: string[], items: Item[], learned = true) => {
    const { exercises, cards } = mode.generate(10, {
      options: ids.map((option) => ({ id: option, learned })),
      items: items.map((i) => ({ item: i, learned: true })),
    });
    return { cards, asked: exercises.map((e) => conjugatePayloadSchema.parse(e.payload)) };
  };
  it('asks the picked cases of words that have them, with the learner’s words in it', () => {
    const { asked, cards } = session(modeOf('cases'), ['genitive'], [city, glasses, go], false);
    expect(cards.map((c) => c.term)).toEqual(['Genitive singular']);
    expect(asked.every((a) => a.prompt === 'Genitive singular')).toBe(true);
    expect(asked.map((a) => a.word)).not.toContain('очки́');
    const own = asked.find((a) => a.word === 'го́род');
    if (own) {
      expect(own).toMatchObject({ rule: '-д → -да', accept: [{ text: 'го́рода' }] });
      expect(own.meaning).toBeUndefined();
    }
  });
  it('gives perfective verbs a future and no present, and takes the pronoun too', () => {
    const present = session(modeOf('conjugation'), ['present'], [receive]).asked;
    expect(present.map((a) => a.word)).not.toContain('позвони́ть');
    expect(present.every((a) => /^Present: /.test(a.prompt) && a.accept.length > 1)).toBe(true);
    const future = session(modeOf('conjugation'), ['future'], [receive]).asked;
    expect(future.map((a) => a.word)).not.toContain('получа́ть');
  });
  it('can ask every form there is, and shows no table for a learned one', () => {
    for (const mode of [modeOf('cases'), modeOf('conjugation')]) {
      for (const { id: option } of mode.options!) {
        const { asked, cards } = session(mode, [option], []);
        expect(asked).toHaveLength(10);
        expect(cards).toEqual([]);
        expect(asked.every((a) => a.meaning && a.accept[0]!.text)).toBe(true);
      }
      expect(mode.generate(5).cards).toHaveLength(mode.options!.length);
    }
  });
});
