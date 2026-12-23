// FR-043, #524: Spanish verb forms by rule. Checked on 2026-12-23 against Wiktionary's conjugation
// tables for every verb on the level lists (`conjugate.test.ts` keeps a sample of each kind).

/** Who does it: yo, tú, él (also usted), nosotros, vosotros, ellos (also ustedes). */
export const PERSONS = ['yo', 'tú', 'él', 'nosotros', 'vosotros', 'ellos'] as const;
export type Person = (typeof PERSONS)[number];

export const TENSES = [
  'present',
  'preterite',
  'imperfect',
  'future',
  'conditional',
  'subjunctive',
  'imperfectSubjunctive',
  'imperative',
] as const;
export type Tense = (typeof TENSES)[number];

type Six = readonly [string, string, string, string, string, string];
const six = (forms: string) => forms.split(' ') as unknown as Six;

// The verbs of each class. A verb that is on no list is taken as regular.
const verbs = (list: string): ReadonlySet<string> => new Set(list.split(' '));
/** e → ie where the stem is stressed: pienso. In -ir verbs e → i elsewhere too: sintió. */
const E_IE = verbs(
  'acertar adherir advertir alentar apretar arrendar arrepentir ascender asentar atender aterrar atravesar calentar cegar cerrar comenzar concernir concertar conferir confesar controvertir convertir defender denegar descender desenterrar despertar desplegar desterrar diferir digerir discernir divertir empezar encender encerrar encomendar enmendar entender enterrar extender fregar gobernar helar herir hervir inferir ingerir interferir invertir malentender manifestar mentar mentir merendar negar nevar pensar perder pervertir plegar preferir quebrar querer recalentar recomendar referir regar remendar renegar requerir restregar reventar revertir segar sembrar sentar sentir serrar sosegar sugerir temblar tender tentar transferir trascender tropezar verter',
);
/** o → ue: cuento, duermo. In -ir verbs o → u elsewhere too: durmió. */
const O_UE = verbs(
  'absolver acordar acostar almorzar apostar aprobar avergonzar cocer colar colgar comprobar consolar contar costar degollar demostrar desenvolver desolar devolver disolver doler dormir encontrar envolver esforzar forzar holgar llover moler morder morir mostrar mover oler poblar poder probar promover recordar reencontrar reforzar remover renovar repoblar resolver retorcer revolver rodar rogar solar soler soltar sonar soñar torcer tostar trocar tronar volar volcar volver',
);
/** e → i: pido, pidió. */
const E_I = verbs(
  'bendecir ceñir competir concebir conseguir contradecir corregir derretir despedir elegir expedir freír gemir impedir medir pedir perseguir predecir proseguir reelegir regir rendir repetir reír reñir seguir servir sonreír teñir vestir',
);
/** -iar and -uar verbs that stress the vowel: envío, actúo. */
const ACCENTED = verbs(
  'acentuar actuar aliar ampliar ansiar atenuar averiar chirriar confiar continuar contrariar criar desafiar desconfiar desviar devaluar efectuar enfriar enviar espiar esquiar evaluar exceptuar expatriar extraviar fiar fotografiar graduar guiar habituar insinuar interactuar liar perpetuar piar puntuar resfriar rociar situar tatuar telegrafiar vaciar valuar variar',
);
/** The same for a vowel inside the stem: reúno, prohíbo, aíslo. */
const INNER_ACCENT: Record<string, string> = {
  reunir: 'reún',
  prohibir: 'prohíb',
  aislar: 'aísl',
  ahijar: 'ahíj',
  aullar: 'aúll',
  maullar: 'maúll',
  ahumar: 'ahúm',
  rehusar: 'rehús',
  cohibir: 'cohíb',
};

interface Irregular {
  /** The yo form of the present, which gives the present subjunctive too. */
  yo?: string;
  present?: Six;
  /** Preterite stem with the endings -e -iste -o -imos -isteis -ieron. */
  strong?: string;
  preterite?: Six;
  imperfect?: Six;
  /** Stem of the future and the conditional. */
  future?: string;
  subjunctive?: Six;
  /** The tú imperative. */
  tu?: string;
  participle?: string;
  gerund?: string;
}

const IRREGULAR: Record<string, Irregular> = {
  ser: {
    present: six('soy eres es somos sois son'),
    preterite: six('fui fuiste fue fuimos fuisteis fueron'),
    imperfect: six('era eras era éramos erais eran'),
    subjunctive: six('sea seas sea seamos seáis sean'),
    tu: 'sé',
  },
  estar: {
    present: six('estoy estás está estamos estáis están'),
    strong: 'estuv',
    subjunctive: six('esté estés esté estemos estéis estén'),
    tu: 'está',
  },
  ir: {
    present: six('voy vas va vamos vais van'),
    preterite: six('fui fuiste fue fuimos fuisteis fueron'),
    imperfect: six('iba ibas iba íbamos ibais iban'),
    subjunctive: six('vaya vayas vaya vayamos vayáis vayan'),
    tu: 've',
    gerund: 'yendo',
  },
  haber: {
    present: six('he has ha hemos habéis han'),
    strong: 'hub',
    future: 'habr',
    subjunctive: six('haya hayas haya hayamos hayáis hayan'),
    tu: 'he',
  },
  tener: { yo: 'tengo', strong: 'tuv', future: 'tendr', tu: 'ten' },
  venir: { yo: 'vengo', strong: 'vin', future: 'vendr', tu: 'ven', gerund: 'viniendo' },
  poner: { yo: 'pongo', strong: 'pus', future: 'pondr', tu: 'pon', participle: 'puesto' },
  salir: { yo: 'salgo', future: 'saldr', tu: 'sal' },
  valer: { yo: 'valgo', future: 'valdr' },
  hacer: { yo: 'hago', strong: 'hic', future: 'har', tu: 'haz', participle: 'hecho' },
  satisfacer: {
    yo: 'satisfago',
    strong: 'satisfic',
    future: 'satisfar',
    tu: 'satisfaz',
    participle: 'satisfecho',
  },
  decir: {
    present: six('digo dices dice decimos decís dicen'),
    strong: 'dij',
    future: 'dir',
    tu: 'di',
    participle: 'dicho',
    gerund: 'diciendo',
  },
  bendecir: {
    yo: 'bendigo',
    strong: 'bendij',
  },
  contradecir: { yo: 'contradigo', strong: 'contradij', participle: 'contradicho' },
  predecir: { yo: 'predigo', strong: 'predij', participle: 'predicho' },
  querer: { strong: 'quis', future: 'querr' },
  poder: { strong: 'pud', future: 'podr', gerund: 'pudiendo' },
  saber: {
    yo: 'sé',
    strong: 'sup',
    future: 'sabr',
    subjunctive: six('sepa sepas sepa sepamos sepáis sepan'),
  },
  caber: { yo: 'quepo', strong: 'cup', future: 'cabr' },
  dar: {
    present: six('doy das da damos dais dan'),
    preterite: six('di diste dio dimos disteis dieron'),
    subjunctive: six('dé des dé demos deis den'),
    tu: 'da',
  },
  ver: {
    present: six('veo ves ve vemos veis ven'),
    preterite: six('vi viste vio vimos visteis vieron'),
    imperfect: six('veía veías veía veíamos veíais veían'),
    subjunctive: six('vea veas vea veamos veáis vean'),
    tu: 've',
    participle: 'visto',
  },
  prever: {
    present: six('preveo prevés prevé prevemos prevéis prevén'),
    preterite: six('preví previste previó previmos previsteis previeron'),
    imperfect: six('preveía preveías preveía preveíamos preveíais preveían'),
    subjunctive: six('prevea preveas prevea preveamos preveáis prevean'),
    tu: 'prevé',
    participle: 'previsto',
  },
  traer: { yo: 'traigo', strong: 'traj' },
  caer: { yo: 'caigo' },
  oír: { present: six('oigo oyes oye oímos oís oyen'), future: 'oir', tu: 'oye' },
  andar: { strong: 'anduv' },
  ducir: { strong: 'duj' },
  asir: { yo: 'asgo' },
  erguir: {
    present: six('yergo yergues yergue erguimos erguís yerguen'),
    subjunctive: six('yerga yergas yerga irgamos irgáis yergan'),
    tu: 'yergue',
  },
  errar: { present: six('yerro yerras yerra erramos erráis yerran'), yo: 'yerro' },
  oler: { present: six('huelo hueles huele olemos oléis huelen') },
  abrir: { participle: 'abierto' },
  cubrir: { participle: 'cubierto' },
  escribir: { participle: 'escrito' },
  describir: { participle: 'descrito' },
  adscribir: { participle: 'adscrito' },
  inscribir: { participle: 'inscrito' },
  suscribir: { participle: 'suscrito' },
  prescribir: { participle: 'prescrito' },
  transcribir: { participle: 'transcrito' },
  romper: { participle: 'roto' },
  volver: { participle: 'vuelto' },
  solver: { participle: 'suelto' },
  morir: { participle: 'muerto' },
  imprimir: { participle: 'impreso' },
  freír: { participle: 'frito' },
  pudrir: { participle: 'podrido' },
};
// The ones that others are made from with a prefix: componer, reproducir, devolver.
const TAKES_PREFIX = verbs(
  'tener venir poner salir valer hacer traer caer ducir abrir cubrir volver solver freír',
);

const strip = (infinitive: string) => infinitive.replace(/se$/, '');
const plain = (text: string) =>
  text.replace(/[áéíóú]/g, (c) => ({ á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' })[c]!);
/** The irregular verb this one is formed like, with what comes before it: componer → com, poner. */
function irregularOf(verb: string): { before: string; verb: string; data: Irregular } | undefined {
  if (Object.hasOwn(IRREGULAR, verb)) return { before: '', verb, data: IRREGULAR[verb]! };
  const base = [...TAKES_PREFIX].find((v) => verb.endsWith(v));
  return base
    ? { before: verb.slice(0, -base.length), verb: base, data: IRREGULAR[base]! }
    : undefined;
}

/** A one-syllable form gets its accent when a prefix goes before it: pon, but compón. */
const accented = (before: string, form: string) =>
  before && /^[^aeiouáéíóú]*[aeo][ns]$/.test(form)
    ? before + form.replace(/[aeo](?=[ns]$)/, (v) => ({ a: 'á', e: 'é', o: 'ó' })[v]!)
    : before + form;

type Ending = 'ar' | 'er' | 'ir';

/** Everything the forms of one verb are built from. */
class Verb {
  readonly verb: string;
  readonly ending: Ending;
  readonly stem: string;
  private readonly irregular;
  constructor(infinitive: string) {
    this.verb = strip(infinitive);
    this.ending = plain(this.verb.slice(-2)) as Ending;
    this.stem = this.verb.slice(0, -2);
    this.irregular = irregularOf(this.verb);
  }

  /** An irregular verb's part, after the prefix of this one. */
  get<K extends keyof Irregular>(key: K): Irregular[K] | undefined {
    return this.irregular?.data[key];
  }
  get before(): string {
    return this.irregular?.before ?? '';
  }

  /** The stem where it is stressed: piens-, cuent-, pid-, enví-. */
  get stressed(): string {
    const { verb, stem } = this;
    for (const [v, accent] of Object.entries(INNER_ACCENT)) {
      if (verb === v) return accent;
    }
    const change = (vowel: string, to: string) => {
      const at = stem.lastIndexOf(vowel);
      return at < 0 ? stem : stem.slice(0, at) + to + stem.slice(at + 1);
    };
    if (ACCENTED.has(verb)) return stem.slice(0, -1) + { i: 'í', u: 'ú' }[stem.at(-1)!]!;
    if (verb === 'adquirir' || verb === 'inquirir') return change('i', 'ie');
    if (/(tener|venir)$/.test(verb)) return change('e', 'ie');
    if (E_IE.has(verb)) return change('e', 'ie');
    if (verb === 'jugar') return 'jueg';
    if (O_UE.has(verb)) return change('o', /[gq]onzar$/.test(verb) ? 'üe' : 'ue');
    if (E_I.has(verb)) return verb.endsWith('eír') ? change('e', 'í') : change('e', 'i');
    return stem;
  }

  /** The -ir stem before -ió, -ieron, -iendo and in sintamos: sint-, durm-, pid-. */
  get raised(): string {
    const { verb, stem } = this;
    if (this.ending !== 'ir') return stem;
    if (verb === 'erguir') return 'irgu';
    const at = Math.max(stem.lastIndexOf('e'), stem.lastIndexOf('o'));
    if (E_IE.has(verb) || E_I.has(verb) || /venir$/.test(verb))
      return /^(discernir|concernir)$/.test(verb) || at < 0
        ? stem
        : `${stem.slice(0, at)}i${stem.slice(at + 1)}`;
    if (O_UE.has(verb)) return `${stem.slice(0, at)}u${stem.slice(at + 1)}`;
    return stem;
  }
}

/** Spelling that keeps the stem's sound before an ending: busc + é → busqué, coj + o → cojo. */
function join(stem: string, end: string, ending: Ending): string {
  const front = /^[eéií]/.test(end);
  let s = stem;
  if (ending === 'ar' && front) {
    if (s.endsWith('gu')) s = `${s.slice(0, -1)}ü`;
    else if (s.endsWith('c')) s = `${s.slice(0, -1)}qu`;
    else if (s.endsWith('g')) s += 'u';
    else if (s.endsWith('z')) s = `${s.slice(0, -1)}c`;
  } else if (ending !== 'ar' && !front) {
    if (s.endsWith('gu')) s = s.slice(0, -1);
    else if (s.endsWith('qu')) s = `${s.slice(0, -2)}c`;
    else if (s.endsWith('g')) s = `${s.slice(0, -1)}j`;
    else if (s.endsWith('c')) s = `${s.slice(0, -1)}z`;
  }
  return s + end;
}

/** -ió, -ieron and -iendo after a vowel (leyó), after ñ or ll (gruñó), or in reír (rio). */
function joinI(stem: string, end: string, verb: string): string {
  if (/[ñ]$|ll$/.test(stem)) return stem + end.slice(1);
  if (/(re|fre)ír$/.test(verb)) return stem.replace(/i$/, '') + end;
  if (/[aeou]$/.test(stem) && !/[gq]u$/.test(stem)) return `${stem}y${end.slice(1)}`;
  return stem + end;
}

const ENDINGS: Record<
  'present' | 'subjunctive' | 'preterite' | 'imperfect',
  Record<Ending, Six>
> = {
  present: {
    ar: six('o as a amos áis an'),
    er: six('o es e emos éis en'),
    ir: six('o es e imos ís en'),
  },
  subjunctive: {
    ar: six('e es e emos éis en'),
    er: six('a as a amos áis an'),
    ir: six('a as a amos áis an'),
  },
  preterite: {
    ar: six('é aste ó amos asteis aron'),
    er: six('í iste ió imos isteis ieron'),
    ir: six('í iste ió imos isteis ieron'),
  },
  imperfect: {
    ar: six('aba abas aba ábamos abais aban'),
    er: six('ía ías ía íamos íais ían'),
    ir: six('ía ías ía íamos íais ían'),
  },
};
const STRONG = six('e iste o imos isteis ieron');
const FUTURE = six('é ás á emos éis án');
const CONDITIONAL = six('ía ías ía íamos íais ían');
const isStressed = (i: number) => i !== 3 && i !== 4;

/** The yo form of a verb in -cer, -cir or -uir: conozco, venzo, construyo; undefined for others. */
function yoOf(v: Verb): string | undefined {
  const { verb, stem } = v;
  if (/[aeiou]c[ei]r$/.test(verb) && !/^(cocer|escocer|mecer|hacer|remecer)$/.test(verb))
    return `${stem.slice(0, -1)}zco`;
  if (/[^gq]uir$/.test(verb)) return `${stem}yo`;
  return undefined;
}

function present(v: Verb, i: number): string {
  const all = v.get('present');
  if (all) return v.before + all[i]!;
  const yo = v.get('yo');
  if (i === 0 && yo) return v.before + yo;
  if (i === 0 && yoOf(v)) return yoOf(v)!;
  const end = ENDINGS.present[v.ending][i]!;
  if (/[^gq]uir$/.test(v.verb) && isStressed(i)) return `${v.stem}y${end}`;
  if (i === 3 && /ír$/.test(v.verb)) return `${v.stem}ímos`;
  return join(isStressed(i) ? v.stressed : v.stem, end, v.ending);
}

function subjunctive(v: Verb, i: number): string {
  const all = v.get('subjunctive');
  if (all) return v.before + all[i]!;
  const end = ENDINGS.subjunctive[v.ending][i]!;
  const yo = v.get('yo') ?? (v.get('present')?.[0] as string | undefined);
  // oler and errar change their stem only where it is stressed.
  if (yo && !['oler', 'errar'].includes(v.verb)) return v.before + yo.slice(0, -1) + end;
  if (yo && isStressed(i)) return yo.slice(0, -1) + end;
  const own = yoOf(v);
  if (own) return own.slice(0, -1) + end;
  return join(isStressed(i) ? v.stressed : v.raised, end, v.ending);
}

function preterite(v: Verb, i: number): string {
  const all = v.get('preterite');
  if (all) return v.before + all[i]!;
  const strong = v.get('strong');
  if (strong) {
    const stem = v.before + strong;
    // hizo keeps its sound; after j the i goes: dijeron.
    if (i === 2) return `${stem.replace(/(hi|fi)c$/, '$1z')}o`;
    if (i === 5 && stem.endsWith('j')) return `${stem}eron`;
    return stem + STRONG[i]!;
  }
  const end = ENDINGS.preterite[v.ending][i]!;
  if (end === 'ió' || end === 'ieron') return joinI(v.raised, end, v.verb);
  // caíste, leímos, oí: the i after a strong vowel is stressed.
  const hiatus = v.ending !== 'ar' && /[aeo]$/.test(v.stem) && /^i(?!e)/.test(end);
  return join(v.stem, hiatus ? `í${end.slice(1)}` : end, v.ending);
}

/** The imperfect subjunctive in -ra, from the ellos preterite: hablaron → hablara, habláramos. */
function imperfectSubjunctive(v: Verb, i: number): string {
  const stem = preterite(v, 5).slice(0, -3);
  const accent = stem.replace(/[ae]$/, (c) => (c === 'a' ? 'á' : 'é'));
  return (i === 3 ? accent : stem) + six('ra ras ra ramos rais ran')[i]!;
}

function imperative(v: Verb, i: number): string | null {
  if (i === 0) return null;
  if (i === 4) return `${v.verb.slice(0, -1)}d`;
  if (i !== 1) return subjunctive(v, i);
  const tu = v.get('tu');
  return tu ? accented(v.before, tu) : present(v, 2);
}

/** A form of one syllable has no accent, by the 2010 spelling: rio, guie, hui. */
const unaccented = (form: string) =>
  /^(?:[gq]u|[^aeiouáéíóú])*(?:[iu][áéó]i?s?|uís?)$/.test(form) ? plain(form) : form;

/**
 * One form of a verb, without its pronoun: `conjugate('levantarse', 'present', 'yo')` is levanto.
 * Null when the verb has no such form (an order to oneself).
 */
export function conjugate(infinitive: string, tense: Tense, person: Person): string | null {
  const form = formOf(new Verb(infinitive), tense, PERSONS.indexOf(person));
  return form && unaccented(form);
}

function formOf(v: Verb, tense: Tense, i: number): string | null {
  switch (tense) {
    case 'present':
      return present(v, i);
    case 'preterite':
      return preterite(v, i);
    case 'imperfect': {
      const all = v.get('imperfect');
      return all ? v.before + all[i]! : v.stem + ENDINGS.imperfect[v.ending][i]!;
    }
    case 'future':
    case 'conditional': {
      const stem = v.get('future');
      return (
        (stem
          ? v.before + stem
          : plain(v.verb.slice(-2)) === v.verb.slice(-2)
            ? v.verb
            : v.stem + 'ir') + (tense === 'future' ? FUTURE : CONDITIONAL)[i]!
      );
    }
    case 'subjunctive':
      return subjunctive(v, i);
    case 'imperfectSubjunctive':
      return imperfectSubjunctive(v, i);
    case 'imperative':
      return imperative(v, i);
  }
}

/** The gerund: hablando, durmiendo, leyendo. */
export function gerund(infinitive: string): string {
  const v = new Verb(infinitive);
  const own = v.get('gerund');
  if (own) return v.before + own;
  return v.ending === 'ar' ? `${v.stem}ando` : joinI(v.raised, 'iendo', v.verb);
}

/** The past participle: hablado, leído, escrito. */
export function participle(infinitive: string): string {
  const v = new Verb(infinitive);
  const own = v.get('participle');
  if (own) return v.before + own;
  if (v.ending === 'ar') return `${v.stem}ado`;
  return `${v.stem}${/[aeo]$/.test(v.stem) ? 'í' : 'i'}do`;
}

/** Whether a form is irregular, beyond the spelling that keeps a sound (busqué, leyó). */
export function isIrregular(infinitive: string, tense: Tense, person: Person): boolean {
  // Built from the ellos preterite: dijeron → dijera.
  if (tense === 'imperfectSubjunctive') return isIrregular(infinitive, 'preterite', 'ellos');
  const i = PERSONS.indexOf(person);
  // An order to usted, nosotros or ustedes is the subjunctive: tenga.
  if (tense === 'imperative' && i !== 1 && i !== 4) {
    return isIrregular(infinitive, 'subjunctive', person);
  }
  const verb = strip(infinitive);
  const ending = plain(verb.slice(-2)) as Ending;
  const stem = verb.slice(0, -2);
  const regular = (() => {
    if (tense === 'future' || tense === 'conditional')
      return stem + ending + (tense === 'future' ? FUTURE : CONDITIONAL)[i]!;
    if (tense === 'imperative')
      return i === 1 ? stem + ENDINGS.present[ending][2] : conjugate(infinitive, tense, person);
    return join(stem, ENDINGS[tense][ending][i]!, ending);
  })();
  return regular !== conjugate(infinitive, tense, person);
}

/** The same for the gerund (durmiendo, but not leyendo) and the participle (escrito, not leído). */
export const isIrregularGerund = (infinitive: string): boolean => {
  const verb = strip(infinitive);
  const stem = verb.slice(0, -2);
  return gerund(infinitive) !== (verb.endsWith('ar') ? `${stem}ando` : joinI(stem, 'iendo', verb));
};
export const isIrregularParticiple = (infinitive: string): boolean =>
  !/[aií]do$/.test(participle(infinitive));

/** Every form of a verb, without pronouns. */
export const formsOf = (infinitive: string): Set<string> =>
  new Set([
    ...TENSES.flatMap((t) => PERSONS.flatMap((p) => conjugate(infinitive, t, p) ?? [])),
    gerund(infinitive),
    participle(infinitive),
  ]);

/** What the conjugator takes: hablar, irse, oír. */
export const isInfinitive = (text: string): boolean => /^\p{L}*[aeií]r(se)?$/u.test(text);
