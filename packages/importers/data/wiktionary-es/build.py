#!/usr/bin/env python3
"""Builds forms.tsv.gz and entries.jsonl.gz from the kaikki.org extract. See README.md.

python3 -I build.py --wiktionary es.jsonl --elelex ELELex.tsv --wordfreq large_es.msgpack.gz \
    --tatoeba spa_sentences_detailed.tsv [--cache slim.jsonl]

Needs Python 3.10 or later and the msgpack package (for wordfreq's file).
"""
import argparse
import collections
import csv
import glob
import gzip
import io
import json
import os
import re
import unicodedata

import msgpack

HERE = os.path.dirname(os.path.abspath(__file__))
LISTS = os.path.join(HERE, '..', 'elelex')

POS = {
    'noun': 'noun', 'name': 'noun', 'verb': 'verb', 'adj': 'adjective', 'adv': 'adverb',
    'pron': 'pronoun', 'det': 'determiner', 'article': 'determiner', 'prep': 'preposition',
    'contraction': 'preposition', 'conj': 'conjunction', 'num': 'number', 'intj': 'interjection',
    'phrase': 'phrase', 'prep_phrase': 'phrase', 'proverb': 'phrase', 'adv_phrase': 'phrase',
}
# ELELex tags by first letter.
ELELEX_POS = {
    'A': 'adjective', 'C': 'conjunction', 'D': 'determiner', 'I': 'interjection', 'N': 'noun',
    'P': 'pronoun', 'R': 'adverb', 'S': 'preposition', 'V': 'verb', 'Z': 'number',
}
SKIP_FORMS = {'table-tags', 'inflection-template', 'class', 'error-unrecognized-form'}
# A form or spelling with one of these tags is left out.
BAD_FORM = {
    'obsolete', 'archaic', 'misspelling', 'abbreviation', 'pronunciation-spelling', 'Internet',
    'nonstandard', 'dated', 'canonical', 'dialectal', 'rare', 'proscribed', 'error-unknown-tag',
    'gender-neutral', 'poetic', 'historical', 'uncommon', 'Leet', 'eye-dialect', 'base-form',
}
WORD = re.compile(r"[^\W\d_]+(?:['’-][^\W\d_]+)*")
SPANISH = re.compile(r"[a-záéíóúüñç]+(?:[ '-][a-záéíóúüñç]+)*", re.I)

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
            forms = [
                [x['form'], x.get('tags', []), 1 if x.get('source') else 0]
                for x in d.get('forms', [])
                if not SKIP_FORMS & set(x.get('tags', [])) and 'combined-form' not in x.get('tags', [])
            ]
            keep = ('glosses', 'tags', 'topics', 'form_of', 'alt_of', 'qualifier')
            entry = {
                'w': d['word'], 'p': d['pos'],
                'h': [[h['name'], h.get('expansion', '')[:300]] for h in d.get('head_templates', [])],
                'f': forms,
                's': [{k: s[k] for k in keep if s.get(k)} for s in d['senses']],
            }
            if out:
                print(json.dumps(entry, ensure_ascii=False, separators=(',', ':')), file=out)
            yield entry
    if out:
        out.close()


def read_lists():
    """Every listed word and phrase with its level, and the extra words of extra-words.tsv."""
    listed, extra = {}, {}
    for path in sorted(glob.glob(os.path.join(LISTS, '*-words.tsv'))):
        for line in open(path, encoding='utf8'):
            if line.strip():
                listed.setdefault(line.strip(), os.path.basename(path)[:2])
    for line in open(os.path.join(HERE, 'extra-words.tsv'), encoding='utf8'):
        word, pos = line.rstrip('\n').split('\t')
        extra[word] = pos
    return listed, extra


def read_elelex(path):
    """Occurrences per million of each (word, part of speech) in the ELELex texts."""
    freq = collections.Counter()
    with open(path, encoding='utf8') as f:
        for row in csv.reader(f, delimiter='\t'):
            pos = ELELEX_POS.get(row[1][:1]) if len(row) > 7 else None
            try:
                freq[row[0].replace('_', ' '), pos] += float(row[7]) if pos else 0
            except ValueError:
                pass  # the heading, and one broken line
    return freq


def read_wordfreq(path):
    """Occurrences per million of each surface."""
    with gzip.open(path) as f:
        bins = msgpack.load(f, raw=False)
    return {w: 10 ** (6 - i / 100) for i, words in enumerate(bins[1:]) for w in words}


def read_tatoeba(path):
    """Surfaces in the sentences: as written, except in lower case for a sentence's first word."""
    seen = collections.Counter()
    with open(path, encoding='utf8') as f:
        for line in f:
            words = WORD.findall(unicodedata.normalize('NFC', line.split('\t')[2]))
            for i, w in enumerate(words):
                seen[w.lower() if i == 0 else w] += 1
    return seen


# --- spelling: stress and accents, for verbs with pronouns attached -----------------------------

ACCENT = dict(zip('aeiou', 'áéíóú'))
PLAIN = {v: k for k, v in ACCENT.items()}


def deaccent(word):
    return ''.join(PLAIN.get(c, c) for c in word)


def nuclei(word):
    """The vowel groups of a word, each as a list of letter positions."""
    groups = []
    for i, c in enumerate(word):
        if deaccent(c) not in 'aeiouü':
            continue
        joined = groups and groups[-1][-1] == i - 1
        if joined:
            prev = word[i - 1]
            weak = c in 'iuü' or prev in 'iuü'
            joined = weak and not (c in 'íú' or prev in 'íú')
        if joined:
            groups[-1].append(i)
        else:
            groups.append([i])
    return groups


def stressed(word):
    """Position of the stressed vowel."""
    for i, c in enumerate(word):
        if c in PLAIN:
            return i
    groups = nuclei(word)
    if not groups:
        return None
    last = word[-1] in 'aeiouns'
    group = groups[-2] if last and len(groups) > 1 else groups[-1]
    return next((i for i in group if word[i] in 'aeo'), group[-1])


def attach(verb, clitics, feature):
    """`verb` with pronouns written on its end: da + me + lo = dámelo."""
    at = stressed(verb)
    if at is None:
        return None
    if feature == '1p' and clitics[0] in ('nos', 'se') and verb.endswith('s'):
        stem = verb[:-1]
    elif feature == '2p' and clitics[0] == 'os' and verb.endswith('d'):
        stem = verb if verb == 'id' else verb[:-1]
    else:
        stem = verb
    word = deaccent(stem) + ''.join(clitics)
    before = deaccent(word)
    after = [g for g in nuclei(before) if g[0] > at]
    c = before[at]
    near = (before[at - 1] if at else '') + before[at + 1]
    # Three or more syllables from the end, or a stressed i or u beside a, e or o (oírlo).
    if len(after) >= 2 or (c in 'iu' and any(v in 'aeo' for v in near) and not silent(before, at)):
        word = word[:at] + ACCENT[c] + word[at + 1:]
    return word


def is_plain(form, tags, forms):
    """False for a form with a pronoun (cómprate), which some tables list as the form itself."""
    if tags[0] in ('infinitive', 'gerund'):
        return form.endswith('ndo') if tags[0] == 'gerund' else False
    if tags[0] != 'imperative':
        return True
    end = {'1p': 'mos', '2p': 'd', '3p': 'n'}.get(tags[1])
    if end:
        return form.endswith(end)
    bare = deaccent(form[:-2])
    return not (form[-2:] in ('te', 'se') and any(t == tags and deaccent(f) == bare for f, t in forms))


def silent(word, at):
    """Whether the u at `at` is the silent one of que, gui."""
    return word[at] == 'u' and at > 0 and word[at - 1] in 'qg' and word[at + 1] in 'ei'


OBJECTS = ['lo', 'la', 'los', 'las']
SINGLE = ['me', 'te', 'se', 'nos', 'os', 'lo', 'la', 'le', 'los', 'las', 'les']
DOUBLE = [(a, b) for a in ('me', 'te', 'se', 'nos', 'os') for b in OBJECTS]
RARE_DOUBLE = [('se', 'me'), ('se', 'te'), ('se', 'le'), ('se', 'nos'), ('se', 'les'), ('te', 'me'),
               ('te', 'le'), ('me', 'le')]
# The pronouns that can follow each imperative: not *siéntase or *siénteme-te.
IMPERATIVE = {
    '2s': ('me', 'te', 'nos', 'lo', 'la', 'le', 'los', 'las', 'les'),
    '3s': ('me', 'se', 'nos', 'lo', 'la', 'le', 'los', 'las', 'les'),
    '1p': ('nos', 'te', 'lo', 'la', 'le', 'los', 'las', 'les'),
    '2p': ('me', 'os', 'nos', 'lo', 'la', 'le', 'los', 'las', 'les'),
    '3p': ('me', 'se', 'nos', 'lo', 'la', 'le', 'los', 'las', 'les'),
}


def combinations(tags, rare):
    """The pronoun combinations a verb form can carry."""
    if tags[0] in ('infinitive', 'gerund'):
        return [(c,) for c in SINGLE] + DOUBLE + (RARE_DOUBLE if rare else [])
    if tags[0] != 'imperative':
        return []
    person = tags[1]
    return [(c,) for c in IMPERATIVE[person]] + [d for d in DOUBLE if d[0] in IMPERATIVE[person] or d[0] == 'se']


# --- from Wiktionary's tags to ours ------------------------------------------------------------


def verb_tags(tags):
    t = set(tags)
    if 'negative' in t:
        return None  # the same as the subjunctive
    if 'participle' in t:
        if not t & {'masculine', 'feminine'}:
            return None
        return ['participle', 'f' if 'feminine' in t else 'm', 'p' if 'plural' in t else 's']
    if 'infinitive' in t:
        return ['infinitive']
    if 'gerund' in t:
        return ['gerund']
    person = '1' if 'first-person' in t else '2' if 'second-person' in t else '3' if 'third-person' in t else None
    # usted and ustedes take the third person.
    if 'third-person' in t or 'second-person-semantically' in t:
        person = '3'
    if not person:
        return None
    person += 'p' if 'plural' in t else 's'
    vos = ['vos'] if 'vos-form' in t else []
    if 'imperative' in t:
        return ['imperative', person] + vos
    if 'subjunctive' in t:
        for tense in ('present', 'imperfect', 'future'):
            if tense in t:
                return ['subjunctive-' + tense, person] + vos
    for tense in ('conditional', 'imperfect', 'preterite', 'future', 'present'):
        if tense in t:
            return [tense, person] + vos
    return None


# How often each verb form is used, roughly; orders the readings of one surface.
SHARE = {
    'infinitive': .14, 'gerund': .03, 'participle m s': .06, 'participle f s': .015,
    'participle m p': .012, 'participle f p': .008, 'present 3s': .2, 'present 1s': .09,
    'present 2s': .05, 'present 3p': .07, 'present 1p': .03, 'present 2p': .003,
    'preterite 3s': .08, 'preterite 1s': .035, 'preterite 3p': .03, 'preterite 2s': .01,
    'preterite 1p': .01, 'preterite 2p': .001, 'imperfect 3s': .06, 'imperfect 1s': .02,
    'imperfect 3p': .02, 'imperfect 2s': .005, 'imperfect 1p': .006, 'imperfect 2p': .0005,
    'subjunctive-present 3s': .03, 'subjunctive-present 1s': .012, 'subjunctive-present 2s': .012,
    'subjunctive-present 3p': .012, 'subjunctive-present 1p': .008, 'subjunctive-present 2p': .001,
    'imperative 2s': .02, 'imperative 3s': .006, 'imperative 3p': .002, 'imperative 1p': .003,
    'imperative 2p': .001,
}
TENSE_SHARE = {
    'future': .01, 'conditional': .01, 'subjunctive-imperfect': .008, 'subjunctive-future': .00001,
}


def share(pos, tags):
    if pos != 'verb':
        tags = [t for t in tags if t in ('m', 'f', 'mf', 's', 'p')]
        part = .7 if 's' in tags else .3 if 'p' in tags else 1
        return part * (.8 if 'f' in tags else 1)
    vos = .03 if 'vos' in tags else 1
    clitic = .1 if tags[-1].startswith('+') else 1
    if clitic < 1:
        # se is an object pronoun only with another: siéntese is not from sentir by chance.
        tags = tags[:-1]
    key = ' '.join(t for t in tags if t != 'vos')
    value = SHARE.get(key)
    if value is None:
        value = TENSE_SHARE.get(tags[0], .001) * (1 if tags[1] == '3s' else .5 if tags[1] == '1s' else .3)
    return value * vos * clitic


# The closed classes, by hand: Wiktionary files each form of these as its own entry.
CLOSED = """
el	el	determiner m s article
la	el	determiner f s article
los	el	determiner m p article
las	el	determiner f p article
lo	el	determiner s article
lo	lo	pronoun m s object
la	lo	pronoun f s object
los	lo	pronoun m p object
las	lo	pronoun f p object
al	a	preposition article
del	de	preposition article
un	un	determiner m s article
una	una	determiner f s article
unos	uno	determiner m p article
unas	uno	determiner f p article
uno	uno	pronoun m s
uno	uno	number m s
una	uno	pronoun f s
unos	uno	pronoun m p
unas	uno	pronoun f p
yo	yo	pronoun s subject
tú	tú	pronoun s subject
vos	vos	pronoun s subject
él	él	pronoun m s subject
ella	él	pronoun f s subject
ello	ello	pronoun s subject
usted	usted	pronoun s subject
ustedes	usted	pronoun p subject
nosotros	nosotros	pronoun m p subject
nosotras	nosotros	pronoun f p subject
vosotros	vosotros	pronoun m p subject
vosotras	vosotros	pronoun f p subject
ellos	ellos	pronoun m p subject
ellas	ellos	pronoun f p subject
mí	mí	pronoun s object
ti	ti	pronoun s object
sí	sí	adverb
gran	gran	adjective mf s
sí	sí	pronoun object
conmigo	conmigo	pronoun s object
contigo	contigo	pronoun s object
consigo	consigo	pronoun object
me	me	pronoun s object
te	te	pronoun s object
se	se	pronoun object
le	le	pronoun s object
les	le	pronoun p object
nos	nos	pronoun p object
os	os	pronoun p object
mi	mi	determiner mf s possessive
mis	mi	determiner mf p possessive
tu	tu	determiner mf s possessive
tus	tu	determiner mf p possessive
su	su	determiner mf s possessive
sus	su	determiner mf p possessive
"""
GENDERED = [('o', 'm s'), ('a', 'f s'), ('os', 'm p'), ('as', 'f p')]


def closed_forms():
    rows = [line.split('\t') for line in CLOSED.strip().split('\n')]
    for stem in ('nuestr', 'vuestr'):
        for end, tags in GENDERED:
            rows.append([stem + end, stem + 'o', f'determiner {tags} possessive'])
            rows.append([stem + end, stem + 'o', f'pronoun {tags} possessive'])
    for stem in ('mí', 'tuy', 'suy'):
        for end, tags in GENDERED:
            rows.append([stem + end, stem + 'o', f'pronoun {tags} possessive'])
    this = [('este', 'esta', 'estos', 'estas'), ('ese', 'esa', 'esos', 'esas'),
            ('aquel', 'aquella', 'aquellos', 'aquellas')]
    for words in this:
        for word, (_, tags) in zip(words, GENDERED):
            rows.append([word, words[0], f'determiner {tags} demonstrative'])
            rows.append([word, words[0], f'pronoun {tags} demonstrative'])
            old = {'este': 'éste', 'esta': 'ésta', 'estos': 'éstos', 'estas': 'éstas', 'ese': 'ése',
                   'esa': 'ésa', 'esos': 'ésos', 'esas': 'ésas', 'aquel': 'aquél',
                   'aquella': 'aquélla', 'aquellos': 'aquéllos', 'aquellas': 'aquéllas'}[word]
            rows.append([old, words[0], f'pronoun {tags} demonstrative'])
    for word in ('esto', 'eso', 'aquello'):
        rows.append([word, word, 'pronoun s demonstrative'])
    return [(s, b, tags.split()) for s, b, tags in rows]


# Surfaces whose readings the frequencies order wrongly: the first ones, by part of speech and base.
FIRST = {}


def read_first():
    path = os.path.join(HERE, 'first-readings.tsv')
    for line in open(path, encoding='utf8'):
        surface, *readings = line.rstrip('\n').split('\t')
        FIRST[surface] = [tuple(r.split(':')) for r in readings]


# --- meanings ------------------------------------------------------------------------------------

OLD = {'obsolete', 'archaic', 'dated', 'historical', 'rare', 'uncommon', 'poetic', 'misspelling',
       'nonstandard', 'proscribed', 'neologism', 'gender-neutral', 'eye-dialect'}
CRUDE = {'vulgar', 'derogatory', 'offensive', 'slur', 'ethnic', 'pejorative'}
# Kept as a label on a sense, so a learner sees that it is not general.
REGIONS = {
    'Spain', 'Mexico', 'El-Salvador', 'Chile', 'Honduras', 'Venezuela', 'Peru', 'Rioplatense',
    'Nicaragua', 'Colombia', 'Bolivia', 'Guatemala', 'Argentina', 'Cuba', 'Dominican-Republic',
    'Ecuador', 'Canary-Islands', 'Costa-Rica', 'Puerto-Rico', 'Paraguay', 'Central-America',
    'Panama', 'Philippines', 'US', 'South-America', 'Uruguay', 'Andalusia', 'Caribbean',
    'Louisiana', 'Aragon', 'Asturias', 'Galicia', 'Valencia', 'Navarre', 'Tenerife', 'Seville',
    'Belize', 'Catalonia', 'Antilles', 'Texas', 'California', 'Morocco', 'Latin-America', 'Lunfardo',
    'regional', 'dialectal',
}
REGISTERS = {'colloquial', 'slang', 'informal', 'formal', 'literary', 'humorous', 'euphemistic',
             'Internet', 'childish', 'vulgar', 'derogatory', 'offensive'} | (OLD - {'misspelling'})
LINK = re.compile(
    r'^(?:[\w/ -]+? )?(?:form|spelling|equivalent|singular|plural|feminine|masculine|diminutive|'
    r'augmentative|degree|clipping|ellipsis|abbreviation|acronym|initialism|contraction|synonym|'
    r'dative|accusative|reflexive|misspelling|participle|infinitive|gerund|apocope|superlative|'
    r'comparative|inflection|pronunciation|letter-case)\b.*? of\b', re.I)


NOTE = re.compile(r'^(?:(?:used|especially|usually|often|indicates|expresses)\b\W+\w+ \w|-\w+$)|\bin the feminine sense', re.I)


def strip_parens(text):
    previous = None
    while previous != text:
        previous = text
        text = re.sub(r'\s*\([^()]*\)|\s*\[[^\[\]]*\]', '', text)
    return re.sub(r'\s+([,;.:])', r'\1', re.sub(r'\s+', ' ', text)).strip(' ,;:')


def split_gloss(gloss, pos):
    """A Wiktionary definition as short meanings: "to talk; to speak" as two."""
    text = gloss.replace('’', "'").replace('“', '"').replace('”', '"')
    text = strip_parens(text) or re.sub(r'[()\[\]]', '', text).strip()
    out = []
    for part in re.split(r'\s*;\s*', text):
        part = part.strip().rstrip('.').strip()
        pieces = re.split(r',\s*', part)
        verb = pos == 'verb' and pieces[0].startswith('to ')
        short = 5 if verb else 3
        plain = all(p and len(p.split()) <= short and '"' not in p for p in pieces) and not any(
            re.match(r'(and|such|especially|usually|often|etc|e\.g|i\.e|including|particularly|like|'
                     r'who|which|that|not|with|as|when|where|used|by)\b', p) or pos in ('noun', 'verb', 'adjective')
            and re.match(r'(in|of|from|on|at)\b', p) for p in pieces[1:])
        if len(pieces) > 1 and plain:
            pieces = [re.sub(r'^or ', '', p) for p in pieces]
            pieces = [p for p in pieces if not re.match('(see|cf) ', p)]
            out += [p if not verb or re.match('(to|can) ?', p) else 'to ' + p for p in pieces]
        elif part:
            out.append(part)
    seen, kept = set(), []
    for m in out:
        m = re.sub(r'\s*,?\s*etc\.?$', '', m).strip(' ,"')
        if pos == 'noun':
            m = re.sub(r'^(?:an?|the) (?=\w)', '', m, flags=re.I) or m
        if m and m.lower() not in seen:
            seen.add(m.lower())
            kept.append(m)
    return kept


def linked_word(sense):
    for key in ('form_of', 'alt_of'):
        for link in sense.get(key, []):
            return link['word']
    return None


def own_meaning(sense, pos):
    """The sense's definition, or None when it only says which word it is a form of."""
    glosses = sense.get('glosses')
    if not glosses or {'misspelling', 'no-gloss', 'empty-gloss'} & set(sense.get('tags', [])):
        return None
    if {'gender-neutral', 'neologism'} <= set(sense.get('tags', [])):
        return None
    gloss = glosses[-1]
    link = LINK.match(gloss) if sense.get('form_of') or sense.get('alt_of') else None
    if not link:
        # "sister; female equivalent of hermano"
        parts = [p for p in re.split(r'\s*;\s*', gloss) if not LINK.match(p)]
        return '; '.join(parts) or (None if sense.get('form_of') or sense.get('alt_of') else gloss)
    rest = re.split(r'[:;]\s*', strip_parens(gloss) if ':' not in gloss and ';' not in gloss else gloss, maxsplit=1)
    if len(rest) > 1 and strip_parens(rest[1]):
        return rest[1]
    if pos in ('pronoun', 'determiner'):
        extra = re.search(r'\(“?([^()”]+)”?\)', gloss)
        return extra.group(1) if extra else None
    return None


def is_variant(sense):
    """Only another spelling or short form of a word: vídeo, buen."""
    return bool(sense.get('alt_of')) and bool(
        {'alternative', 'misspelling', 'obsolete', 'apocopic', 'pronunciation-spelling', 'archaic',
         'uppercase', 'lowercase', 'nonstandard', 'dated'} & set(sense.get('tags', [])))


class Lemma:
    """The entries of one base word with one part of speech (and, for a noun, one gender)."""

    def __init__(self, written, pos, gender, proper):
        self.written, self.pos, self.gender, self.proper = written, pos, gender, proper
        self.senses, self.forms, self.spellings = [], [], []
        self.plural = self.feminine = self.masculine = None
        self.plural_only = False
        self.senses_later = []


# Nouns of either gender with one meaning are taught as the first one of the headword line
# (el arte, el mar, el azúcar), except these, which most speakers use as feminine.
EITHER_BUT_F = {'sartén', 'radio'}


def noun_gender(entry):
    """(gender, plural only) from the headword line."""
    line = entry['h'][0][1] if entry['h'] else ''
    line = line[len(entry['w']):] if line.startswith(entry['w']) else ''
    line = line.split('(')[0]
    m, f = re.search(r'\bm\b', line), re.search(r'\bf\b', line)
    if m and f and 'same meaning' in line:  # el mar or la mar: teach one of them
        first = 'f' if entry['w'] in EITHER_BUT_F or f.start() < m.start() else 'm'
        return first, False
    gender = 'mf' if m and f else 'm' if m else 'f' if f else None
    if not gender:
        tags = {t for s in entry['s'] for t in s.get('tags', [])}
        gender = 'mf' if {'masculine', 'feminine'} <= tags else 'm' if 'masculine' in tags else 'f' if 'feminine' in tags else None
    return gender, bool(re.search(r'\bpl\b', line)) and 'plural' not in (entry['h'][0][1].split('(')[1] if '(plural ' in entry['h'][0][1] else '')


def clean(form):
    return unicodedata.normalize('NFC', form)


def is_inflected(sense):
    """A plural or feminine: varias, gatas. Not a comparative such as mayor."""
    return bool(sense.get('form_of')) and not {'comparative', 'superlative'} & set(sense.get('tags', []))


def build_lemmas(entries, wanted):
    """The base words, the other spellings, and the forms that have an entry of their own."""
    lemmas, variants, formof = {}, {}, collections.defaultdict(list)
    verb_forms = collections.defaultdict(list)
    for e in entries:
        written = clean(e['w'])
        pos = POS.get(e['p'])
        if not pos or not SPANISH.fullmatch(written):
            continue
        proper = e['p'] == 'name'
        if pos == 'verb' and not re.search('[aeií]r(se)?$', written.split(' ')[0]):
            for s in e['s']:
                if linked_word(s) and s.get('form_of'):
                    verb_forms[clean(linked_word(s))].append((written, s.get('tags', [])))
            continue  # a verb form, with a note on its use
        senses, words = [], e['s']
        for s in words:
            meaning = own_meaning(s, pos)
            tags = s.get('tags', [])
            if is_variant(s) and not (meaning and 'apocopic' in tags and written in wanted):
                continue
            if 'superlative' in tags and s.get('form_of') and written not in wanted:
                continue
            if meaning or (s.get('alt_of') and not is_variant(s)):
                senses.append((meaning, s))
        links = [(linked_word(s), s) for s in words if linked_word(s)]
        if pos in ('pronoun', 'determiner', 'adjective') and written not in wanted and any(map(is_inflected, words)):
            senses = []
        if not senses:
            for target, s in links:
                if is_variant(s):
                    variants.setdefault((written, pos), (clean(target), s.get('tags', [])))
                elif s.get('form_of'):
                    formof[written].append((clean(target), pos, s.get('tags', [])))
                    if pos == 'verb':
                        verb_forms[clean(target)].append((written, s.get('tags', [])))
            if pos != 'noun' or not any('female equivalent' in s.get('glosses', [''])[-1] for s in words):
                continue
        gender, plural_only = noun_gender(e) if pos == 'noun' else (None, False)
        base = written
        reflexive = pos == 'verb' and ' ' not in written and re.search(r'[aeií]rse$', written)
        if reflexive:
            base = written[:-2]
        key = (base, pos, gender, proper)
        lemma = lemmas.setdefault(key, Lemma(*key))
        if reflexive:
            lemma.senses_later += senses
        else:
            lemma.senses += senses
        lemma.plural_only |= plural_only
        for target, s in links:
            if 'female equivalent' in s.get('glosses', [''])[-1]:
                lemma.masculine = clean(target)
        for form, tags, table in e['f']:
            form, t = clean(form), set(tags)
            if form == '-' or t & BAD_FORM:
                continue
            if pos == 'verb':
                vt = verb_tags(tags) if table else None
                if reflexive:
                    form = re.sub(r'^(?:(?:me|te|se|nos|os|le) )+', '', form)
                    if vt == ['gerund'] and form.endswith('ndose'):
                        form = deaccent(form[:-2])
                    elif vt and vt[0] in ('infinitive', 'gerund', 'imperative'):
                        vt = None  # with its pronoun; made again below
                    if vt:
                        lemma.forms.append((form, vt))
                elif vt and ' ' not in form:
                    lemma.forms.append((form, vt))
                continue
            if 'alternative' in t:
                if SPANISH.fullmatch(form) and form != written and form not in lemma.spellings:
                    lemma.spellings.append(form)
                continue
            if table or not SPANISH.fullmatch(form):
                continue
            if t & {'diminutive', 'augmentative', 'superlative', 'comparative', 'neuter', 'standard', 'dative'}:
                continue
            if pos == 'noun':
                if t == {'plural'}:
                    lemma.plural = lemma.plural or form
                    lemma.forms.append((form, [gender or 'm', 'p']))
                elif t == {'feminine'} and gender in ('m', 'mf'):
                    lemma.feminine = lemma.feminine or form
                    lemma.forms.append((form, ['f', 's']))
                elif t == {'feminine', 'plural'}:
                    lemma.forms.append((form, ['f', 'p']))
                elif t == {'masculine'} and gender == 'f':
                    lemma.masculine = lemma.masculine or form
            elif t & {'feminine', 'masculine', 'plural'}:
                g = 'mf' if {'feminine', 'masculine'} <= t else 'f' if 'feminine' in t else 'm' if 'masculine' in t else None
                if t == {'plural'}:
                    g = 'mf' if not any(x[1] == ['feminine'] for x in e['f']) else 'm'
                lemma.forms.append((form, [g, 'p' if 'plural' in t else 's']))
                if t == {'feminine'}:
                    lemma.feminine = lemma.feminine or form
    for lemma in lemmas.values():
        if lemma.pos == 'verb' and not any(t[0] == 'present' and ' ' not in f for f, t in lemma.forms):
            # No table (antojar): the forms that have entries.
            found = [(form, verb_tags(tags)) for form, tags in verb_forms.get(lemma.written, []) + verb_forms.get(lemma.written + 'se', [])
                     if not any(t.startswith('object') for t in tags)]
            lemma.forms += [(form, tags) for form, tags in found if tags]
    return lemmas, variants, formof


def read_primary():
    """(word, part of speech, gender) to the meanings written by hand, in the file's order."""
    out = {}
    for line in open(os.path.join(HERE, 'primary-meanings.tsv'), encoding='utf8'):
        word, pos, meanings = line.rstrip('\n').split('\t')
        pos, _, gender = pos.partition(' ')
        if (word, pos, gender or None) in out:
            raise SystemExit(f'primary-meanings.tsv has {word} ({pos}) twice')
        out[word, pos, gender or None] = [m.strip() for m in meanings.split(';')]
    return out


def penalty(tags):
    """Later in the entry: regional, then old, then rough senses."""
    t = set(tags)
    local = bool(t & (REGIONS - {'Latin-America', 'South-America'}))
    return (4 if t & CRUDE else 0) + (2 if t & (OLD - {'neologism', 'gender-neutral'}) else 0) + (1 if local or 'slang' in t else 0)


def make_senses(lemma, by_word, given):
    """[(meanings, labels, crude)], the everyday ones first."""
    out = []
    for meaning, s in lemma.senses + lemma.senses_later:
        tags = s.get('tags', [])
        if meaning is None:  # "clipping of televisión": the meaning is that word's
            target = linked_word(s)
            meaning = next((m for x in by_word.get(target, ()) if x.pos == lemma.pos
                            for m, _ in x.senses if m), None) or s['glosses'][-1]
        meanings = [m for m in split_gloss(meaning, lemma.pos) if 'spelling alphabet' not in m
                    and m.count('"') % 2 == 0 and m.count('(') == m.count(')')]  # cut in the middle
        if meanings:
            labels = [t for t in tags if t in REGIONS or t in REGISTERS]
            if len(labels) > 3:  # half of the countries: just say so
                labels = [t for t in labels if t not in REGIONS] + ['regional']
            out.append((penalty(tags), meanings[:4], [t.replace('-', ' ') for t in labels], bool(set(tags) & CRUDE)))
    # "Used before words referring to people": a note on how to use the word, not what it means.
    clean = [(p, [m for m in ms if not NOTE.search(m)], labels, crude) for p, ms, labels, crude in out]
    out = [x for x in clean if x[1]] or out
    out.sort(key=lambda x: x[0])
    if any(p < 2 for p, *_ in out):
        out = [x for x in out if x[0] < 2 or x[0] >= 4]  # old senses only when there is no other
    own = [x for x in out if not all(m.startswith('synonym of') for m in x[1])]
    out = own if own or given else out
    seen = set()
    if given:
        seen = {m.lower() for m in given}
        out.insert(0, (0, given, [], False))
    kept = []
    for i, (_, meanings, labels, crude) in enumerate(out):
        if i or not given:
            meanings = [m for m in meanings if m.lower() not in seen]
            seen |= {m.lower() for m in meanings}
        if meanings:
            kept.append((meanings, labels, crude))
    # A rough sense is worth knowing (coger in Latin America), so the limit does not cut it.
    return [k for k in kept if not k[2]][:8] + [k for k in kept if k[2]][:2]


def make_entries(lemmas, by_word, primary, wanted, extra, elelex, wordfreq, bases):
    """The dictionary's lines, a word's most common part of speech first."""
    order = {}
    for i, (word, pos, gender) in enumerate(primary):
        order.setdefault((word, pos, gender), i)
    entries, used = [], set()
    for lemma in lemmas.values():
        w, pos, gender = lemma.written, lemma.pos, lemma.gender
        given = None
        if not lemma.proper:
            key = (w, pos, gender) if (w, pos, gender) in primary else (w, pos, None)
            siblings = [x for x in by_word[w] if x.pos == pos and not x.proper]
            if key in primary and (key[2] or siblings[0] is lemma):
                given = primary[key]
                used.add(key)
        senses = make_senses(lemma, by_word, given)
        if not senses:
            continue
        if lemma.proper:
            if all(re.search(r'\b(given name|surname|nickname|letter|diminutive)\b', m) for ms, *_ in senses for m in ms):
                continue
            if w not in bases:
                continue
        entry = {'id': ':'.join(filter(None, [w, 'name' if lemma.proper else pos, gender])), 'written': w, 'pos': pos}
        if lemma.proper:
            entry['name'] = True
        if gender:
            entry['gender'] = gender
        feminine = lemma.feminine
        if feminine and (pos == 'adjective' or pos == 'noun' and gender != 'f' and related(w, feminine)):
            entry['feminine'] = feminine
        if lemma.plural_only:
            entry['pluralOnly'] = True
        elif pos == 'noun' and lemma.plural and not lemma.proper:
            entry['plural'] = lemma.plural
        spellings = [x for x in lemma.spellings if x not in wanted and x != w][:3]
        if spellings:
            entry['spellings'] = spellings
        if w in wanted or elelex.get((w, pos)) or (wordfreq.get(w, 0) >= 1 and not elelex.get((w, None))):
            entry['common'] = True
        entry['senses'] = [
            {'meanings': m, **({'labels': labels} if labels else {}), **({'crude': True} if crude else {})}
            for m, labels, crude in senses]
        rank = (w, order.get((w, pos, gender), order.get((w, pos, None), len(order))) if not lemma.proper else 1e9,
                lemma.proper, pos != extra.get(w, pos), -elelex.get((w, pos), 0), -(wordfreq.get(w, 0) if pos == 'number' else 0))
        entries.append((rank, len(entries), entry))
    entries.sort(key=lambda x: x[:2])
    unused = set(primary) - used
    if unused:
        print('primary-meanings.tsv rows with no entry:', sorted(map(str, unused)))
    return [e for *_, e in entries]


def borrowed(word, by_word, variants, formof):
    """A listed word that Wiktionary has only as a form of another takes that word's meanings."""
    targets = [(target, pos) for (w, pos), (target, _) in variants.items() if w == word]
    targets += [(target, pos) for target, pos, _ in formof.get(word, []) if pos != 'verb']
    out = {}
    for target, pos in targets:
        for x in by_word.get(target, ()):
            if x.pos == pos and pos not in out:
                lemma = out[pos] = Lemma(word, pos, x.gender, False)
                lemma.senses = list(x.senses)
                lemma.plural_only = word in formof
                if not lemma.plural_only and x.plural:
                    lemma.plural = word + 's' if word[-1] in 'aeiou' else word
                    lemma.forms = [(lemma.plural, [x.gender or 'm', 'p'])]
                if pos == 'verb':
                    lemma.forms = [(f.replace('mobl', 'mueb'), t) for f, t in x.forms]
    return list(out.values())


def related(masculine, feminine):
    """gato and gata, profesor and profesora; not yegua and caballo."""
    m, f = deaccent(masculine), deaccent(feminine)
    return f == m + 'a' or (m[-1] in 'oe' and f == m[:-1] + 'a')


def main():
    args = argparse.ArgumentParser()
    for name in ('wiktionary', 'elelex', 'wordfreq', 'tatoeba'):
        args.add_argument('--' + name, required=True)
    args.add_argument('--cache', help='where to keep the reduced extract between runs')
    args = args.parse_args()

    read_first()
    listed, extra = read_lists()
    wanted = {**listed, **extra}
    elelex, wordfreq = read_elelex(args.elelex), read_wordfreq(args.wordfreq)
    tatoeba = read_tatoeba(args.tatoeba)
    lemmas, variants, formof = build_lemmas(slim(args.wiktionary, args.cache), wanted)
    by_word = collections.defaultdict(list)
    for lemma in lemmas.values():
        by_word[lemma.written].append(lemma)
    primary = read_primary()
    for word in wanted:
        if not by_word.get(word):
            for lemma in borrowed(word, by_word, variants, formof):
                lemmas[word, lemma.pos, lemma.gender, False] = lemma
                by_word[word].append(lemma)
    for word, pos, gender in primary:  # meanings given by hand for a word Wiktionary lacks
        if not any(x.pos == pos and not x.proper for x in by_word[word]):
            lemma = lemmas[word, pos, gender, False] = Lemma(word, pos, gender, False)
            by_word[word].append(lemma)

    # A feminine noun leads to its masculine, unless the lists have the feminine itself.
    to_masculine = {}
    for lemma in lemmas.values():
        m = lemma.masculine
        if lemma.pos != 'noun' or lemma.proper or lemma.written in wanted or not m or not related(m, lemma.written):
            continue
        if any(x.pos == 'noun' for x in by_word.get(m, [])) and (m in wanted or not any(s[0] for s in lemma.senses)):
            to_masculine[lemma.written] = m

    for lemma in lemmas.values():  # archiduquesa: nothing of its own to say
        if lemma.pos == 'noun' and lemma.written not in wanted and lemma.masculine and not any(
                s[0] for s in lemma.senses) and any(x.pos == 'noun' for x in by_word.get(lemma.masculine, [])):
            to_masculine[lemma.written] = lemma.masculine

    def lemma_freq(word, pos, proper):
        if proper:
            return wordfreq.get(word.lower(), 0) * .1
        known = elelex.get((word, pos))
        if known:
            return known
        others = any(elelex.get((word, p)) for p in ELELEX_POS.values())
        # A word ELELex does not have is not common, whatever else is spelled the same.
        guess = min(wordfreq.get(word, 0) * {'verb': .7, 'adverb': .02, 'interjection': .01}.get(pos, .05), 1)
        return min(guess, .05) if others else guess

    def attested(surface):
        return surface in tatoeba or wordfreq.get(surface, 0) >= .1

    rows = collections.defaultdict(dict)  # surface -> (base, tags) -> score

    def add(surface, base, tags, score=None):
        if base not in wanted and not attested(surface):
            return
        # A phrase becomes one token, so only the wanted ones are here.
        if ' ' in surface and base not in wanted:
            return
        proper = 'proper' in tags
        if score is None:
            score = lemma_freq(base, tags[0], proper) * share(tags[0], tags[1:] or [''])
            if tags[0] == 'adjective' and base in listed:
                score *= 3  # ELELex counts many a cansado under cansar
        key = (base, ' '.join(tags))
        rows[surface][key] = max(score, rows[surface].get(key, 0))

    closed = closed_forms()
    closed_surfaces = collections.defaultdict(set)
    for surface, base, tags in closed:
        closed_surfaces[surface].add(tags[0])
        add(surface, base, tags, max(lemma_freq(base, tags[0], False) * share(tags[0], tags[1:]), .01))

    imperative_index = collections.defaultdict(list)
    for lemma in lemmas.values():
        w, pos = lemma.written, lemma.pos
        if pos == 'verb' and ' ' not in w:
            seen = {(w, 'infinitive')}
            forms = [(w, ['infinitive'])]
            for form, tags in lemma.forms:
                if not is_plain(form, tags, lemma.forms):
                    continue
                spellings = [form]
                if tags[0] == 'preterite' and re.search('(iar|eír)$', w) and re.search('i[eo]$', form):
                    spellings.append(form[:-1] + ACCENT[form[-1]])  # rió, the spelling before 2010
                for spelling in spellings:
                    if (spelling, ' '.join(tags)) not in seen:
                        seen.add((spelling, ' '.join(tags)))
                        forms.append((spelling, tags))
            for form, tags in forms:
                add(form, w, ['verb'] + tags)
                if tags[0] in ('infinitive', 'gerund', 'imperative'):
                    imperative_index[deaccent(form)].append((form, w, tags))
                    if w in wanted:
                        for c in combinations(tags, False):
                            surface = attach(form, c, tags[-1])
                            if surface:
                                add(surface, w, ['verb'] + tags + ['+' + '+'.join(c)])
            continue
        if lemma.proper:
            if not (tatoeba.get(w, 0) >= 2 or wordfreq.get(w.lower(), 0) >= 1) or not w[0].isupper():
                continue
        elif any(p != 'noun' for p in closed_surfaces.get(w, ())) and pos in ('determiner', 'pronoun', 'preposition', 'number', 'adjective'):
            continue
        if pos == 'noun':
            base = to_masculine.get(w, w)
            head = ['noun'] + (['proper'] if lemma.proper else [])
            g = [lemma.gender] if lemma.gender else []
            add(w, base, head + g + ['p' if lemma.plural_only else 's'])
            for form, tags in lemma.forms:
                if form in wanted and form != w and tags[0] == 'f' and lemma.gender != 'f':
                    continue  # hermana is listed: not a form of hermano
                if tags[0] == 'f' and lemma.gender != 'f':
                    single = form if tags[1] == 's' else re.sub('s$', '', form)
                    if not related(w, single) and any(x.pos == 'noun' for x in by_word.get(single, ())):
                        continue  # rata is not a form of ratón
                    if single in wanted or (single != w and any(
                            x.pos == 'noun' and x.gender == 'f' for x in by_word.get(single, ())) and to_masculine.get(single) != w):
                        continue
                add(form, base, head + tags)
            continue
        gendered = pos in ('adjective', 'determiner', 'pronoun', 'number')
        if gendered and lemma.forms:
            both = any(t[0] == 'mf' for _, t in lemma.forms) or not any(t[0] == 'f' for _, t in lemma.forms)
            add(w, w, [pos, 'mf' if both else 'm', 's'])
        else:
            add(w, w, [pos])
        for form, tags in lemma.forms:
            if gendered and (form not in wanted or pos == 'adjective' and form not in extra):
                add(form, w, [pos] + tags)

    # Pronoun combinations of the other verbs, where the texts have them.
    for surface in {w.lower() for w in tatoeba} | {w for w, f in wordfreq.items() if f >= .1}:
        for cut in ((3, 3), (2, 3), (3, 2), (2, 2), (0, 3), (0, 2)):
            size = sum(cut)
            if len(surface) <= size + 1:
                continue
            stem, first, last = surface[:-size], surface[-size:len(surface) - cut[1]], surface[-cut[1]:]
            clitics = tuple(c for c in (first, last) if c)
            if any(c not in SINGLE for c in clitics):
                continue
            plain = deaccent(stem)
            for candidate in (plain, plain + 's', plain + 'd'):
                for form, base, tags in imperative_index.get(candidate, ()):
                    if base in wanted and len(clitics) < 2 or clitics not in combinations(tags, True):
                        continue
                    if attach(form, clitics, tags[-1]) == surface:
                        add(surface, base, ['verb'] + tags + ['+' + '+'.join(clitics)])

    # Other spellings and short forms: vídeo to video, buen to bueno.
    def resolve(word, pos, depth=0):
        if any(x.pos == pos for x in by_word.get(word, ())) or depth > 3:
            return word
        target = variants.get((word, pos))
        return resolve(target[0], pos, depth + 1) if target else None

    for (word, pos), (target, tags) in variants.items():
        base = resolve(target, pos)
        if word in wanted or not base or word == base or closed_surfaces.get(word):
            continue
        if rows.get(word) and set(tags) & {'misspelling', 'obsolete', 'archaic', 'Internet', 'pronunciation-spelling', 'dialectal'}:
            continue  # hay is not a misspelt ahí
        rare = None if 'apocopic' in tags else min(wordfreq.get(word, 0) * .1, lemma_freq(base, pos, False))
        found = [x for x in by_word[base] if x.pos == pos]
        if 'apocopic' in tags:
            add(word, base, [pos, 'mf' if 'feminine' in tags else 'm', 's'])
        elif pos == 'noun':
            g = found[0].gender
            add(word, base, ['noun'] + (['proper'] if found[0].proper else []) + ([g] if g else []) + ['s'], rare)
            if found[0].plural and not found[0].proper:
                add(re.sub('s?$', 's', word) if word[-1] in 'aeiou' else word + 'es', base, ['noun', g or 'm', 'p'])
        elif pos != 'verb':
            add(word, base, [pos], rare)

    # Forms no table has: diminutives, superlatives and odd plurals.
    for word, targets in formof.items():
        if word in wanted:
            continue
        for target, pos, tags in targets:
            t = set(tags)
            for up, up_pos, up_tags in formof.get(target, ()):  # buenísimas, buenísimo, bueno
                if up_pos == pos and 'superlative' in up_tags and not by_word.get(target):
                    target, t = up, t | {'superlative'}
                    break
            if pos == 'verb' or not any(x.pos == pos for x in by_word.get(target, ())) or closed_surfaces.get(word):
                continue
            base = to_masculine.get(target, target)
            if pos == 'noun' and 'feminine' in t and 'plural' not in t and not related(base, word) and by_word.get(word):
                continue
            if any(b == base and k.split()[0] == pos for b, k in rows.get(word, ())):
                continue
            extra_tag = [x for x in ('superlative', 'diminutive', 'augmentative') if x in t]
            g = 'mf' if {'masculine', 'feminine'} <= t else 'f' if 'feminine' in t else 'm' if 'masculine' in t else None
            if not g and pos == 'noun':
                g = next(x.gender for x in by_word[target] if x.pos == pos)
            add(word, base, [pos] + ([g] if g else []) + (['p' if 'plural' in t else 's'] if g else []) + extra_tag)

    known = {}

    def has_meaning(base):
        """Whether the dictionary will have the base word; a form of nothing is no use."""
        if base not in known:
            known[base] = base in wanted or any((base, x.pos, g) in primary for x in by_word[base] for g in (x.gender, None)) or any(
                make_senses(x, by_word, None) for x in by_word[base])
        return known[base]

    # Readings so unlikely that they would only mislead.
    lines, count, analyses = [], 0, 0
    for surface in sorted(rows, key=lambda s: s.encode()):
        readings = rows[surface]
        first = FIRST.get(surface) or ([(extra[surface], surface)] if surface in extra else [])

        def rank(item):
            (base, tags), score = item
            pos = tags.split()[0]
            at = next((i for i, r in enumerate(first) if r[0] == pos and (len(r) < 2 or r[1] == base) and all(x in tags.split() for x in r[2:])), len(first))
            return at, -score, base, tags

        ordered = sorted(readings.items(), key=rank)
        best = max(readings.values())
        ordered = [r for r in ordered if has_meaning(r[0][0])]
        if not ordered:
            continue
        kept = [r for r in ordered if r[1] >= best / 3000 or r[0][0] in wanted or rank(r)[0] < len(first)]
        count += 1
        for (base, tags), _ in kept:
            lines.append(f'{surface}\t{base}\t{tags}\n')
            analyses += 1
    write_gz('forms.tsv.gz', ''.join(lines))
    bases = {line.split('\t')[1] for line in lines}
    print('surfaces', count, 'analyses', analyses, 'bases', len(bases))
    print('wanted words that are no base:', [w for w in wanted if w not in bases])

    entries = make_entries(lemmas, by_word, primary, wanted, extra, elelex, wordfreq, bases)
    write_gz('entries.jsonl.gz', ''.join(json.dumps(e, ensure_ascii=False, separators=(',', ':')) + '\n' for e in entries))
    ids = collections.Counter(e['id'] for e in entries)
    written = {e['written'] for e in entries}
    print('entries', len(entries), 'words', len(written), 'common', sum('common' in e for e in entries))
    print('ids used twice:', [i for i, n in ids.items() if n > 1][:10])
    print('wanted words with no entry:', [w for w in wanted if w not in written])
    missing = sorted(b for b in bases if b not in written and b[0].islower())
    print('other bases with no entry:', len(missing), missing[:20])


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
