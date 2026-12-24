#!/usr/bin/env python3
"""Builds forms.tsv.gz and entries.jsonl.gz from the kaikki.org extract. See README.md."""
import argparse
import collections
import glob
import gzip
import importlib.util
import io
import json
import os
import re
import sys
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
LISTS = os.path.join(HERE, '..', 'kelly-ru')

# How a definition is cut into short meanings is the same for every language of Wiktionary.
sys.dont_write_bytecode = True
_spec = importlib.util.spec_from_file_location('es', os.path.join(HERE, '..', 'wiktionary-es', 'build.py'))
es = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(es)

# The app's English is American.
AMERICAN = {
    'centre': 'center', 'centred': 'centered', 'theatre': 'theater', 'colour': 'color', 'coloured': 'colored', 'colouring': 'coloring',
    'colourless': 'colorless', 'colourful': 'colorful', 'favourite': 'favorite', 'favour': 'favor', 'favourable': 'favorable',
    'neighbour': 'neighbor', 'neighbouring': 'neighboring', 'neighbourhood': 'neighborhood', 'neighbourly': 'neighborly', 'metre': 'meter',
    'kilometre': 'kilometer', 'centimetre': 'centimeter', 'millimetre': 'millimeter', 'litre': 'liter', 'grey': 'gray', 'greyish': 'grayish',
    'pyjamas': 'pajamas', 'mum': 'mom', 'yoghurt': 'yogurt', 'labour': 'labor', 'honour': 'honor', 'honourable': 'honorable',
    'honoured': 'honored', 'travelling': 'traveling', 'traveller': 'traveler', 'programme': 'program', 'behaviour': 'behavior',
    'armour': 'armor', 'armoured': 'armored', 'harbour': 'harbor', 'humour': 'humor', 'flavour': 'flavor', 'rumour': 'rumor',
    'odour': 'odor', 'vapour': 'vapor', 'splendour': 'splendor', 'tyre': 'tire', 'plough': 'plow', 'ploughing': 'plowing',
    'moustache': 'mustache', 'cheque': 'check', 'jewellery': 'jewelry', 'jeweller': 'jeweler', 'analyse': 'analyze', 'organise': 'organize',
    'realise': 'realize', 'recognise': 'recognize', 'defence': 'defense', 'offence': 'offense', 'licence': 'license', 'catalogue': 'catalog',
    'sceptic': 'skeptic', 'sceptical': 'skeptical', 'scepticism': 'skepticism', 'aeroplane': 'airplane', 'aluminium': 'aluminum',
    'whisky': 'whiskey', 'mould': 'mold', 'skilful': 'skillful', 'fulfil': 'fulfill',
}
AMERICAN_WORDS = re.compile(r'\b(' + '|'.join(AMERICAN) + r')(s?)\b', re.I)


def american(meanings):
    def one(m):
        word = AMERICAN[m[1].lower()]
        return (word.capitalize() if m[1][0].isupper() else word) + m[2]
    # “theatre/theater” and “liter, litre” were two spellings of one word.
    done = [re.sub(r'\b([\w-]+)/\1\b', r'\1', AMERICAN_WORDS.sub(one, m)) for m in meanings]
    return list(dict.fromkeys(done))


POS = {'noun': 'noun', 'name': 'noun', 'verb': 'verb', 'adj': 'adjective', 'adv': 'adverb', 'pron': 'pronoun',
       'det': 'determiner', 'num': 'number', 'prep': 'preposition', 'conj': 'conjunction', 'particle': 'particle',
       'intj': 'interjection', 'phrase': 'phrase', 'prep_phrase': 'phrase', 'proverb': 'phrase'}
SKIP = {'table-tags', 'inflection-template', 'class', 'romanization', 'dated', 'obsolete', 'archaic', 'error-unrecognized-form',
        'error-unknown-tag'}
CASES = ['nominative', 'genitive', 'dative', 'accusative', 'instrumental', 'prepositional', 'partitive', 'locative', 'paucal']
WORD = re.compile(r"[^\W\d_]+(?:['’-][^\W\d_]+)*")
RUSSIAN = re.compile(r'[а-яё]+(?:[ -][а-яё]+)*', re.I)
STRESS = '\u0301'
VOWELS = 'аеёиоуыэюя'

# --- reading the inputs -------------------------------------------------------------------------


def slim(path, cache):
    """The entries with only the fields used here."""
    if cache and os.path.exists(cache):
        with open(cache, encoding='utf8') as f:
            yield from map(json.loads, f)
        return
    out = open(cache, 'w', encoding='utf8') if cache else None
    with open(path, encoding='utf8') as f:
        for line in f:
            d = json.loads(line)
            if d['pos'] not in POS:
                continue
            keep = ('glosses', 'tags', 'form_of', 'alt_of')
            senses = [{k: s[k] for k in keep if s.get(k)} for s in d['senses']]
            # A case or a person of another word: that word's own table has it.
            senses = [s for s in senses if not is_inflected(s)]
            if not senses:
                continue
            entry = {
                'w': d['word'], 'p': d['pos'],
                'h': [h.get('expansion', '')[:300] for h in d.get('head_templates', [])][:1],
                'f': [[x['form'], x.get('tags', [])] for x in d.get('forms', []) if not SKIP & set(x.get('tags', []))],
                's': senses,
            }
            if out:
                print(json.dumps(entry, ensure_ascii=False, separators=(',', ':')), file=out)
            yield entry
    if out:
        out.close()


INFLECTED = {'nominative', 'genitive', 'dative', 'accusative', 'instrumental', 'prepositional', 'first-person',
             'second-person', 'third-person', 'imperative', 'short-form', 'partitive', 'locative', 'adverbial', 'plural', 'neuter'}


def is_inflected(sense):
    tags = set(sense.get('tags', []))
    return 'form-of' in tags and (bool(tags & INFLECTED) or 'past' in tags and 'participle' not in tags)


def read_lists():
    """Every listed word and phrase with its level."""
    listed = {}
    for path in sorted(glob.glob(os.path.join(LISTS, '*-words.tsv'))):
        for line in open(path, encoding='utf8'):
            if line.strip():
                listed.setdefault(line.strip(), os.path.basename(path)[:2])
    return listed


# --- spelling and stress ------------------------------------------------------------------------


def bare(form):
    """Without the stress mark, which is not part of the spelling."""
    return unicodedata.normalize('NFC', unicodedata.normalize('NFD', form).replace(STRESS, '').replace('\u0300', ''))


def marked(form):
    """The stressed form as it is shown: no mark where there is nothing to choose (a word of one syllable, ё)."""
    def one(match):
        word = match[0]
        plain = bare(word).lower()
        if sum(c in VOWELS for c in plain) < 2 or 'ё' in plain:
            return bare(word)
        return word
    form = unicodedata.normalize('NFD', form).replace('\u0300', '')
    form = re.sub(r'([ИиЕе])(\u0306|\u0308)', lambda m: unicodedata.normalize('NFC', m[0]), form)
    return re.sub(r"[^\W\d_\u0301](?:[^\W\d_]|[\u0301-])*", one, form)


def spellings_of(form):
    """'(по)лу́чше' is two forms; marks such as * and ^ are the table's own."""
    form = re.sub(r'[*^△]+', '', form).strip()
    if form in ('', '-', '—'):
        return []
    if '(' in form:
        return [re.sub(r'\([^)]*\)', '', form), re.sub(r'[()]', '', form)]
    return [form]


def fold(word):
    """With е for ё, as most texts are written."""
    return word.replace('ё', 'е').replace('Ё', 'Е')


# --- the forms of a word ------------------------------------------------------------------------

GENDER = {'masculine': 'm', 'feminine': 'f', 'neuter': 'n'}


def adjective_tags(tags):
    """The leading tags of each form an adjective's table row stands for."""
    t = set(tags)
    genders = ['p'] if 'plural' in t else [GENDER[g] for g in ('masculine', 'feminine', 'neuter') if g in t]
    if 'short-form' in t:
        return [['short', g] for g in genders]
    return [[case, g] for case in CASES if case in t for g in genders]


def verb_tags(tags):
    t = set(tags)
    person = '1' if 'first-person' in t else '2' if 'second-person' in t else '3' if 'third-person' in t else ''
    number = 'p' if 'plural' in t else 's'
    if 'infinitive' in t:
        return [['infinitive']]
    if 'participle' in t:
        # The declined participles come from entries of their own.
        return [['gerund', 'present' if 'present' in t else 'past']] if 'adverbial' in t else []
    if 'imperative' in t:
        return [['imperative', number]]
    if 'past' in t:
        return [['past', 'p' if 'plural' in t else GENDER[g]] for g in GENDER if g in t][:1]
    if person and ('present' in t or 'future' in t):
        return [['present' if 'present' in t else 'future', person + number]]
    return []


# Written by hand, because Wiktionary puts all pronouns in one table: nominative, genitive, dative,
# accusative, instrumental, prepositional. The second row has the forms used after a preposition.
PERSONAL = {
    'я': ['я', 'меня́', 'мне', 'меня́', 'мной мно́ю', 'мне'], 'ты': ['ты', 'тебя́', 'тебе́', 'тебя́', 'тобо́й тобо́ю', 'тебе́'],
    'он': ['он', 'его́ него́', 'ему́ нему́', 'его́ него́', 'им ним', 'нём'], 'оно': ['оно́', 'его́ него́', 'ему́ нему́', 'его́ него́', 'им ним', 'нём'],
    'она': ['она́', 'её неё', 'ей ней', 'её неё', 'ей ней е́ю не́ю', 'ней'], 'мы': ['мы', 'нас', 'нам', 'нас', 'на́ми', 'нас'],
    'вы': ['вы', 'вас', 'вам', 'вас', 'ва́ми', 'вас'], 'они': ['они́', 'их них', 'им ним', 'их них', 'и́ми ни́ми', 'них'],
    'себя': ['', 'себя́', 'себе́', 'себя́', 'собо́й собо́ю', 'себе́'], 'кто': ['кто', 'кого́', 'кому́', 'кого́', 'кем', 'ком'],
    'что': ['что', 'чего́', 'чему́', 'что', 'чем', 'чём'], 'никто': ['никто́', 'никого́', 'никому́', 'никого́', 'нике́м', ''],
    'ничто': ['ничто́ ничего́', 'ничего́', 'ничему́', 'ничто́ ничего́', 'ниче́м', ''], 'некто': ['не́кто', '', '', '', '', ''],
    'нечто': ['не́что', '', '', 'не́что', '', ''], 'некого': ['', 'не́кого', 'не́кому', 'не́кого', 'не́кем', ''], 'нечего': ['', 'не́чего', 'не́чему', 'не́чего', 'не́чем', ''],
    'друг друга': ['', 'друг дру́га', 'друг дру́гу', 'друг дру́га', 'друг дру́гом', ''],
}
for _word, _suffix in (('кто', '-то'), ('кто', '-нибудь'), ('кто', '-либо'), ('что', '-то'), ('что', '-нибудь'), ('что', '-либо')):
    # Кто́-нибудь: the stress stays on the first part, also where that is one syllable.
    PERSONAL[_word + _suffix] = [f and (f if '\u0301' in f or 'ё' in f else re.sub('([аеиоуыэюя])', '\\1\u0301', f, count=1)) + _suffix for f in PERSONAL[_word]]
PERSONAL['кое-кто'] = [f and 'ко́е-' + bare(f) for f in PERSONAL['кто']]
PERSONAL['кое-что'] = [f and 'ко́е-' + bare(f) for f in PERSONAL['что']]
# The part of speech of the words whose table stands under another one, and of words that are mostly one thing.
CLOSED = {'весь': 'determiner', 'этот': 'determiner', 'тот': 'determiner', 'мой': 'determiner', 'твой': 'determiner', 'свой': 'determiner',
          'наш': 'determiner', 'ваш': 'determiner', 'чей': 'determiner', 'сам': 'determiner', 'такой': 'determiner', 'какой': 'determiner',
          'самый': 'determiner', 'каждый': 'determiner', 'любой': 'determiner', 'который': 'pronoun', 'никакой': 'determiner',
          'некоторый': 'determiner', 'другой': 'adjective', 'иной': 'adjective'}
INVARIABLE = {'его': 'его́', 'её': 'её', 'их': 'их'}
SPOKEN = {'во': 'в', 'со': 'с', 'ко': 'к', 'об': 'о', 'обо': 'о', 'изо': 'из', 'ото': 'от', 'подо': 'под', 'надо': 'над', 'передо': 'перед',
          'безо': 'без', 'б': 'бы', 'ж': 'же', 'чтоб': 'чтобы', 'ль': 'ли'}


class Lemma:
    """The entries of one base word with one part of speech."""

    def __init__(self, written, pos, proper):
        self.written, self.pos, self.proper = written, pos, proper
        self.senses, self.senses_later, self.forms, self.spellings = [], [], [], []
        self.gender = self.stressed = None
        self.animate = self.plural_only = self.indeclinable = False
        self.aspect, self.partners, self.feminine = None, [], None


def head(entry, lemma):
    """Gender, animacy, aspect and stress from the headword line and the marked forms."""
    line = entry['h'][0] if entry['h'] else ''
    stressed = re.split(r' or |[*^]', line.split(' • ')[0])[0].strip()
    line = line.split(' • ')[-1].split(') ', 1)[-1].split(' (')[0]
    if lemma.stressed is None and bare(stressed) == lemma.written:
        lemma.stressed = marked(stressed)
    words = line.split()
    if lemma.pos == 'noun' and lemma.gender is None:
        genders = [g for g in ('m', 'f', 'n') if g in words]
        lemma.gender = 'mf' if {'m', 'f'} <= set(genders) else genders[0] if genders else None
        lemma.animate = 'anim' in words
        lemma.plural_only = 'pl' in words
        lemma.indeclinable = 'indeclinable' in (entry['h'][0] if entry['h'] else '')
    if lemma.pos == 'verb' and lemma.aspect is None:
        lemma.aspect = 'both' if {'impf', 'pf'} <= set(words) else 'imperfective' if 'impf' in words else 'perfective' if 'pf' in words else None


def add_forms(entry, lemma):
    pos = lemma.pos
    for form, tags in entry['f']:
        t = set(tags)
        if pos == 'verb' and not t & {'canonical', 'infinitive'} and len(t & {'imperfective', 'perfective'}) == 1 and not t & {'participle', 'past', 'present'}:
            lemma.partners += [marked(x) for x in spellings_of(form) if RUSSIAN.fullmatch(bare(x))]
            continue
        if 'alternative' in t:
            continue
        if pos == 'noun':
            number = 'p' if 'plural' in t else 's'
            rows = [[case, number] for case in CASES if case in t and (t & {'singular', 'plural'} or case == 'paucal')]
            if 'locative' in t:
                form = re.sub(r'^(?:в|во|на) ', '', form)
        elif pos == 'verb':
            rows = verb_tags(tags)
        elif pos in ('adjective', 'determiner', 'pronoun'):
            rows = [['comparative']] if 'comparative' in t else adjective_tags(tags)
        elif pos == 'number':
            genders = [GENDER[g] for g in GENDER if g in t]
            rows = [[case, *genders[:1]] for case in CASES if case in t]
        elif pos == 'adverb':
            rows = [['comparative']] if 'comparative' in t else []
        else:
            rows = []
        for x in spellings_of(form):
            if ' ' in x and ' ' not in lemma.written or not RUSSIAN.fullmatch(bare(x)):
                continue  # бу́ду чита́ть
            for row in rows:
                if (marked(x), row) not in lemma.forms:
                    lemma.forms.append((marked(x), row))


def participle(entry):
    """(verb, tags) when the entry is a participle: прочитанный of прочитать."""
    for s in entry['s']:
        t = set(s.get('tags', []))
        if {'form-of', 'participle'} <= t and 'adverbial' not in t:
            return bare(s['form_of'][0]['word']), ['participle', 'present' if 'present' in t else 'past', 'passive' if 'passive' in t else 'active']
    return None


# Two words written the same, where Wiktionary puts the less common one first.
FIRST = {('засыпать', 'verb'): 'засыпа́ть'}  # to fall asleep; засы́пать is to cover


def common_first(entries):
    later = []
    for entry in entries:
        want = FIRST.get((entry['w'], entry['p']))
        if want and not any(h.startswith(want) for h in entry['h']):
            later.append(entry)
        else:
            yield entry
    yield from later


def build_lemmas(entries):
    """Lemmas by (word, part of speech, name or not), participles, and spellings of other words."""
    lemmas, participles = {}, []
    for entry in common_first(entries):
        w, pos = entry['w'], POS[entry['p']]
        if not RUSSIAN.fullmatch(w) or not entry['h'] and not entry['f']:
            continue
        verb = participle(entry)
        if verb:
            forms = []
            for form, tags in entry['f']:
                if not {'alternative', 'canonical'} & set(tags):
                    forms += [(marked(x), row) for x in spellings_of(form) for row in adjective_tags(tags)]
            participles.append((w, *verb, forms))
            continue
        if w in CLOSED and pos in ('adjective', 'pronoun', 'determiner', 'adverb'):
            pos = CLOSED[w]
        proper = entry['p'] == 'name'
        variant = [s for s in entry['s'] if es.is_variant(s)]
        lemma = lemmas.setdefault((w, pos, proper), Lemma(w, pos, proper))
        if len(variant) == len(entry['s']):  # only another spelling: шоппинг
            lemma.alt = bare(es.linked_word(variant[0]) or '')
        else:
            lemma.full = True
        head(entry, lemma)
        add_forms(entry, lemma)
        for s in entry['s']:
            meaning = es.own_meaning(s, pos)
            if meaning:
                lemma.senses.append((meaning, s))
            elif s.get('form_of') or s.get('alt_of'):
                target = s.get('form_of') or s.get('alt_of')
                lemma.senses_later.append((None, {**s, 'form_of': [{'word': bare(target[0]['word'])}]}))
    for x in lemmas.values():
        if hasattr(x, 'full'):  # бытие is a word, and also a spelling of бытиё
            x.alt = None
    return lemmas, participles


# --- order of the readings of a surface ------------------------------------------------------------

# Which case a form most likely is, all else being equal: книги is seen as "of a book" and as "books".
CASE_RANK = {'nominative': 0, 'accusative': 1, 'genitive': 2, 'prepositional': 3, 'dative': 4, 'instrumental': 5, 'partitive': 7, 'locative': 6, 'paucal': 7}
POS_RANK = {'pronoun': 0, 'preposition': 0, 'conjunction': 1, 'determiner': 1, 'particle': 2, 'number': 2, 'adverb': 3, 'noun': 4, 'verb': 4,
            'adjective': 5, 'phrase': 6, 'interjection': 7}
# Which part of speech a dictionary entry shows first; a noun like красный (a Red) is rarer than the adjective.
ENTRY_RANK = {**POS_RANK, 'adjective': 3.5}


STRESSED = {}
DESCRIBING = {}  # новая, новое, новые: the lemma новый


def stress_of(word, lemmas):
    """A word inside a phrase with its stress, when only one is possible."""
    if not STRESSED:
        found = collections.defaultdict(set)
        for x in lemmas.values():
            if ' ' not in x.written and not x.proper:
                found[x.written].add(x.stressed or x.written)
                for form, _ in x.forms:
                    found[bare(form)].add(form)
        STRESSED.update({w: next(iter(f)) for w, f in found.items() if len(f) == 1})
        STRESSED.update({bare(w): w for (w,) in read_tsv('phrase-stress.tsv')})
    return STRESSED.get(word, word)


def fill_phrase(x, lemmas):
    """Gives a phrase its stress and the forms it has: стиральную машину, играл роль, дня рождения."""
    parts = x.written.split()
    x.stressed = ' '.join(stress_of(p, lemmas) for p in parts)
    if len(x.forms) > 2 or x.pos not in ('noun', 'verb'):
        return
    if parts[0] == 'не':  # не хватать
        verb = lemmas[parts[1], 'verb', False]
        x.forms, x.aspect = [(f'не {form}', row) for form, row in verb.forms], verb.aspect
        return
    if not DESCRIBING:
        for y in lemmas.values():
            if y.pos in ('adjective', 'determiner'):
                DESCRIBING.update({bare(form): y for form, row in y.forms if row[0] == 'nominative'})
    first = lemmas.get((parts[0], x.pos, False))
    tail = ''.join(' ' + stress_of(p, lemmas) for p in parts[1:])
    if first and first.forms and (x.pos == 'verb' or parts[0] not in DESCRIBING):
        x.forms = [(form + tail, row) for form, row in first.forms]
        x.gender, x.animate, x.aspect = first.gender, first.animate, first.aspect
        return
    describing = DESCRIBING.get(parts[0])
    noun = lemmas.get((parts[1], 'noun', False))
    if x.pos != 'noun' or not describing or not noun:
        return
    tail = ''.join(' ' + stress_of(p, lemmas) for p in parts[2:])
    x.gender, x.animate = noun.gender, noun.animate
    for form, (case, number) in ((f, r) for f, r in noun.forms if len(r) == 2):
        want = 'p' if number == 'p' else (noun.gender or 'm')[0]
        for other, row in describing.forms:
            # The accusative of a man or an animal is the genitive: the table has both.
            if row == [case, want] and (case != 'accusative' or want in 'fn' or bare(other).endswith(('го', 'х')) == noun.animate):
                x.forms.append((f'{other} {form}{tail}', [case, number]))


def add_by_hand(lemmas, primary, level):
    """The listed words Wiktionary lacks, or has only as a form of another word."""
    for stressed, pos, how, of in read_tsv('extra-entries.tsv'):
        word = bare(stressed)
        x = lemmas.setdefault((word, pos, False), Lemma(word, pos, False))
        x.stressed, x.alt = stressed, None
        if how == 'plural':  # родители: the plural of родитель, taught as a word of its own
            one = lemmas[of, 'noun', False]
            x.forms = [(form, row) for form, row in one.forms if row[-1:] == ['p'] and bare(form)[:2] == word[:2]]
            one.forms = [(form, row) for form, row in one.forms if row[-1:] != ['p'] or bare(form) == of]
            x.gender, x.animate, x.plural_only = one.gender, one.animate, True
        elif how == 'like':  # авитаминоз goes like диагноз
            model = lemmas[of, pos, False]
            shared = len(os.path.commonprefix([of[::-1], word[::-1]]))
            old, new = marked_stem(model.stressed or of, shared), marked_stem(stressed, shared)
            x.gender, x.animate, x.aspect, x.indeclinable = model.gender, model.animate, model.aspect, model.indeclinable
            for form, row in model.forms:
                if form.startswith(old):
                    x.forms.append((new + form[len(old):], row))
                elif form.startswith(bare(old)):
                    x.forms.append((bare(new) + form[len(bare(old)):], row))
            if pos == 'adjective':
                x.forms = [(form, row) for form, row in x.forms if row[0] in CASES]
        elif how.startswith('and '):  # чей-нибудь: чей with something after it
            x.forms = [(form + how[4:], row) for form, row in lemmas[of, pos, False].forms]
    for w, pos in primary:
        if ' ' in w and (w, pos, False) not in lemmas:
            lemmas[w, pos, False] = Lemma(w, pos, False)
    for (w, pos, _), x in lemmas.items():
        if ' ' in w and w in level:
            fill_phrase(x, lemmas)


def marked_stem(stressed, ending):
    """The word without its last letters, not counting the stress mark."""
    while ending:
        ending -= stressed[-1] != '\u0301'
        stressed = stressed[:-1]
    return stressed


def read_tsv(name):
    path = os.path.join(HERE, name)
    if not os.path.exists(path):
        return []
    return [line.rstrip('\n').split('\t') for line in open(path, encoding='utf8') if line.strip()]


def all_forms(lemmas, participles, level):
    """[(surface, base, tags, stressed, rank)]"""
    rows = []
    levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

    def add(form, base, tags, extra=0):
        surface = bare(form)
        rank = (levels.index(level[base]) if base in level else 7, POS_RANK.get(tags[0], 6), extra + CASE_RANK.get(tags[1] if len(tags) > 1 else '', 0))
        rows.append((surface, base, ' '.join(tags), form, rank))
        if 'ё' in surface.lower():
            rows.append((fold(surface), base, ' '.join(tags), form, rank))

    for (w, pos, proper), x in lemmas.items():
        if getattr(x, 'alt', None) and w not in level:
            continue
        if w in PERSONAL or w in SPOKEN and pos not in ('adverb', 'adjective'):
            continue
        extra = ['proper'] if proper else []
        start = x.stressed or w
        if pos == 'noun':
            tail = [x.gender] if x.gender else []
            tail.append('animate' if x.animate else 'inanimate')
            tail += extra
            if x.indeclinable or not x.forms:
                add(start, w, [pos, 'nominative', 'p' if x.plural_only else 's', *tail])
            for form, row in x.forms:
                add(form, w, [pos, *row, *tail])
        elif pos == 'verb':
            aspect = [x.aspect] if x.aspect else []
            if not any(row == ['infinitive'] for _, row in x.forms):
                add(start, w, [pos, 'infinitive', *aspect])
            for form, row in x.forms:
                # Two verbs may be written alike, and the tense tells which: помнит (remembers), помнёт (will crumple).
                other = {('future', 'imperfective'): 'perfective', ('present', 'perfective'): 'imperfective'}.get((row[0], x.aspect))
                add(form, w, [pos, *row, *([other] if other else aspect)], 3 if other else 0)
        elif pos in ('adjective', 'determiner', 'pronoun', 'number'):
            if not any(row[:1] == ['nominative'] for _, row in x.forms):
                add(start, w, [pos] if not x.forms else [pos, 'nominative', 'm'])
            for form, row in x.forms:
                add(form, w, [pos, *row])
        else:
            add(start, w, [pos])
            for form, row in x.forms:
                add(form, w, [pos, *row])
    for w, cases in PERSONAL.items():
        for case, forms in zip(CASES, cases):
            for form in re.split(r' (?!дру)', forms) if forms else []:
                add(form, w, ['pronoun', case])
    for w, form in INVARIABLE.items():
        add(form, w, ['determiner', 'possessive'], 3)
    for w, base in SPOKEN.items():
        add(w, base, ['particle' if base in ('бы', 'же', 'ли') else 'conjunction' if base == 'чтобы' else 'preposition'])
    for w, verb, tags, forms in participles:
        for form, row in forms:
            add(form, verb, ['verb', *tags, *row], 4)
    return rows


# --- the dictionary -----------------------------------------------------------------------------


def key_forms(x):
    """The forms a course needs, stressed and in a fixed order, '' where there is none."""
    first = {}
    for form, row in x.forms:
        first.setdefault(' '.join(row), form)
    if x.pos == 'noun' and first and not x.indeclinable:
        return [first.get(f'{case} {n}', '') for n in 'sp' for case in CASES[:6]]
    if x.pos == 'verb' and first:
        tense = 'future' if x.aspect == 'perfective' else 'present'
        return [first.get(f'{tense} {p}', '') for p in ('1s', '2s', '3s', '1p', '2p', '3p')] + [
            first.get(k, '') for k in ('past m', 'past f', 'past n', 'past p', 'imperative s', 'imperative p')]
    if x.pos == 'adjective' and first:
        return [first.get(k, '') for k in ('nominative m', 'nominative f', 'nominative n', 'nominative p', 'short m', 'short f', 'short n', 'short p', 'comparative')]
    return None


def make_entries(lemmas, by_word, primary, level, freq, bases):
    order = {k: i for i, k in enumerate(primary)}
    entries, used = [], set()
    for (w, pos, proper), x in lemmas.items():
        if getattr(x, 'alt', None) and w not in level:
            continue
        given = primary.get((w, pos)) if not proper or all(y.proper for y in by_word[w]) else None
        if given:
            used.add((w, pos))
        rare = given == ['-']  # by hand: not worth teaching
        senses = es.make_senses(x, by_word, None if rare else given)
        if rare:
            senses = [(m, list(dict.fromkeys([*labels, 'rare'])), crude) for m, labels, crude in senses]
        if not senses:
            continue
        if proper:
            if all(re.search(r'\b(given name|surname|nickname|letter|diminutive|patronymic)\b', m) for ms, *_ in senses for m in ms):
                continue
            if w not in bases:
                continue
        entry = {'id': ':'.join(filter(None, [w, 'name' if proper else pos])), 'written': w, 'pos': pos}
        if proper:
            entry['name'] = True
        if x.stressed and x.stressed != w:
            entry['stressed'] = x.stressed
        if x.gender:
            entry['gender'] = x.gender
        if x.animate:
            entry['animate'] = True
        if x.plural_only:
            entry['pluralOnly'] = True
        if x.indeclinable:
            entry['indeclinable'] = True
        if x.aspect:
            entry['aspect'] = x.aspect
        partners = list(dict.fromkeys(p for p in x.partners if bare(p) != w))[:3]
        if partners:
            entry['partners'] = partners
        if w in level:
            forms = key_forms(x)
            if forms and any(forms):
                entry['forms'] = forms
        spellings = [s for s in dict.fromkeys(x.spellings) if s not in (w, fold(w)) and s not in level and not re.search(r'ъ$|ъ[ -]', s)][:3]
        if spellings:
            entry['spellings'] = spellings
        if w in level or freq.get(w, 0) >= 1:
            entry['common'] = True
        entry['senses'] = [{'meanings': american(m), **({'labels': labels} if labels else {}), **({'crude': True} if crude else {})} for m, labels, crude in senses]
        rank = (w, proper, 1e9 if rare else order.get((w, pos), 1e9), ENTRY_RANK.get(pos, 9))
        entries.append((rank, len(entries), entry))
    for w, pos in primary:
        if (w, pos) not in used:  # a part of speech Wiktionary lacks: пора, it is time
            stressed = next((y.stressed for y in by_word[w] if y.stressed and y.stressed != w), None)
            entries.append(((w, False, order[w, pos], 0), len(entries), {
                'id': f'{w}:{pos}', 'written': w, 'pos': pos, **({'stressed': stressed} if stressed else {}), 'common': True, 'senses': [{'meanings': american(primary[w, pos])}]}))
    entries.sort(key=lambda e: e[:2])
    return [e for *_, e in entries], sorted(set(primary) - used)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--wiktionary', required=True)
    parser.add_argument('--wordfreq', required=True, help='large_ru.msgpack.gz of wordfreq')
    parser.add_argument('--tatoeba', required=True, help='rus_sentences_detailed.tsv')
    parser.add_argument('--cache')
    parser.add_argument('--lemma-frequencies', help='also write how often each base word occurs, to choose words by')
    args = parser.parse_args()
    level = read_lists()
    freq = es.read_wordfreq(args.wordfreq)
    seen = es.read_tatoeba(args.tatoeba)
    lemmas, participles = build_lemmas(slim(args.wiktionary, args.cache))
    for x in lemmas.values():
        alt = getattr(x, 'alt', None)
        if alt and (alt, x.pos, x.proper) in lemmas:
            lemmas[alt, x.pos, x.proper].spellings.append(x.written)
    primary = {(w, pos): [m.strip() for m in meanings.split(';')] for w, pos, meanings in read_tsv('primary-meanings.tsv')}
    add_by_hand(lemmas, primary, level)
    by_word = collections.defaultdict(list)
    for x in lemmas.values():
        by_word[x.written].append(x)
    rows = all_forms(lemmas, participles, level)
    if args.lemma_frequencies:
        lemma_frequencies(rows, freq, args.lemma_frequencies)
    wanted = {base for base in level} | {w for w, _ in primary}
    kept, bases = collections.defaultdict(dict), set()
    for surface, base, tags, stressed, rank in rows:
        if base in wanted or surface in seen or freq.get(surface.lower(), 0) >= 0.1:
            if (base, tags) not in kept[surface] or kept[surface][base, tags][0] > rank:
                kept[surface][base, tags] = (rank, stressed)
            bases.add(base)
    first = {(s, b): i for i, (s, b) in enumerate(read_tsv('first-readings.tsv'))}
    lines, readings = [], 0
    for surface in sorted(kept, key=lambda s: s.encode()):
        ordered = sorted(kept[surface].items(), key=lambda kv: ((surface, kv[0][0]) not in first, kv[1][0], kv[0]))
        for (base, tags), (_, stressed) in ordered:
            readings += 1
            lines.append('\t'.join([surface, base, tags] + ([stressed] if stressed != surface else [])))
    entries, unmatched = make_entries(lemmas, by_word, primary, level, freq, bases)
    write_gz('forms.tsv.gz', '\n'.join(lines) + '\n')
    write_gz('entries.jsonl.gz', ''.join(json.dumps(e, ensure_ascii=False, separators=(',', ':')) + '\n' for e in entries))
    have = {e['written'] for e in entries}
    print(len(kept), 'forms,', readings, 'readings,', len(bases), 'base words')
    print(len(entries), 'entries for', len(have), 'words,', sum('common' in e for e in entries), 'common')
    print('by hand, not in Wiktionary:', len(unmatched), ' '.join(w for w, _ in unmatched))
    print('listed, no entry:', sorted(set(level) - have))
    print('listed, no form:', sorted(w for w in level if w not in bases and w not in kept))
    words = sum(seen.values())
    known = sum(n for w, n in seen.items() if w in kept or w.lower() in kept)
    print(f'{known / words:.1%} of {words} words of the sentences are in the file')
    print('most common that are not:', ' '.join(w for w, _ in seen.most_common(60000) if w not in kept and w.lower() not in kept)[:1500])


def lemma_frequencies(rows, freq, path):
    """A surface's count is shared evenly by the base words it may belong to."""
    bases = collections.defaultdict(set)
    for surface, base, *_ in rows:
        bases[surface.lower()].add(base)
    total = collections.Counter()
    for surface, owners in bases.items():
        for base in owners:
            total[base] += freq.get(surface, 0) / len(owners)
    with open(path, 'w', encoding='utf8') as f:
        for base, n in total.most_common():
            if n > 0:
                print(base, round(n, 2), sep='\t', file=f)


def write_gz(name, text):
    """A gzip file with no date in it, so the same input gives the same bytes."""
    data = io.BytesIO()
    with gzip.GzipFile(fileobj=data, mode='wb', compresslevel=9, mtime=0, filename='') as f:
        f.write(text.encode())
    with open(os.path.join(HERE, name), 'wb') as f:
        f.write(data.getvalue())
    print(name, len(text.encode()), 'bytes,', len(data.getvalue()), 'compressed')


if __name__ == '__main__':
    main()
