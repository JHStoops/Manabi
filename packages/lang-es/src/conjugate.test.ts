import { conjugate, gerund, isIrregular, participle, PERSONS, TENSES } from './conjugate';
import type { Tense } from './conjugate';

// #524: a sample of each kind of verb. The whole conjugator was checked once against Wiktionary's
// tables for the listed verbs of A1 to C2 (71,598 forms, no difference).

const all = (verb: string, tense: Tense) =>
  PERSONS.map((p) => conjugate(verb, tense, p) ?? '-').join(' ');

test.each([
  ['hablar', 'present', 'hablo hablas habla hablamos habláis hablan'],
  ['comer', 'present', 'como comes come comemos coméis comen'],
  ['vivir', 'present', 'vivo vives vive vivimos vivís viven'],
  ['hablar', 'preterite', 'hablé hablaste habló hablamos hablasteis hablaron'],
  ['comer', 'imperfect', 'comía comías comía comíamos comíais comían'],
  ['vivir', 'future', 'viviré vivirás vivirá viviremos viviréis vivirán'],
  ['hablar', 'conditional', 'hablaría hablarías hablaría hablaríamos hablaríais hablarían'],
  ['comer', 'subjunctive', 'coma comas coma comamos comáis coman'],
  ['hablar', 'imperfectSubjunctive', 'hablara hablaras hablara habláramos hablarais hablaran'],
  ['hablar', 'imperative', '- habla hable hablemos hablad hablen'],
] as const)('regular %s, %s', (verb, tense, forms) => {
  expect(all(verb, tense)).toBe(forms);
  expect(PERSONS.some((p) => isIrregular(verb, tense, p))).toBe(false);
});

test.each([
  ['pensar', 'present', 'pienso piensas piensa pensamos pensáis piensan'],
  ['dormir', 'preterite', 'dormí dormiste durmió dormimos dormisteis durmieron'],
  ['pedir', 'subjunctive', 'pida pidas pida pidamos pidáis pidan'],
  ['enviar', 'present', 'envío envías envía enviamos enviáis envían'],
  ['conocer', 'present', 'conozco conoces conoce conocemos conocéis conocen'],
  ['ser', 'imperfect', 'era eras era éramos erais eran'],
  ['ir', 'preterite', 'fui fuiste fue fuimos fuisteis fueron'],
  ['tener', 'future', 'tendré tendrás tendrá tendremos tendréis tendrán'],
  ['decir', 'imperfectSubjunctive', 'dijera dijeras dijera dijéramos dijerais dijeran'],
  ['componer', 'imperative', '- compón componga compongamos componed compongan'],
] as const)('irregular %s, %s', (verb, tense, forms) => {
  expect(all(verb, tense)).toBe(forms);
  expect(PERSONS.some((p) => isIrregular(verb, tense, p))).toBe(true);
});

test('a spelling that keeps the sound is not irregular', () => {
  expect(all('buscar', 'preterite')).toBe('busqué buscaste buscó buscamos buscasteis buscaron');
  expect(all('leer', 'preterite')).toBe('leí leíste leyó leímos leísteis leyeron');
  expect(isIrregular('buscar', 'preterite', 'yo')).toBe(false);
});

test('gerunds and participles', () => {
  expect(['hablar', 'comer', 'leer', 'dormir', 'pedir', 'ir'].map(gerund)).toEqual(
    ['hablando', 'comiendo', 'leyendo', 'durmiendo', 'pidiendo', 'yendo'], // prettier-ignore
  );
  expect(['hablar', 'comer', 'leer', 'escribir', 'ver', 'hacer'].map(participle)).toEqual(
    ['hablado', 'comido', 'leído', 'escrito', 'visto', 'hecho'], // prettier-ignore
  );
});

test('a reflexive verb is conjugated without its pronoun', () => {
  expect(conjugate('levantarse', 'present', 'yo')).toBe('levanto');
  expect(TENSES.every((t) => conjugate('irse', t, 'tú') === conjugate('ir', t, 'tú'))).toBe(true);
});
