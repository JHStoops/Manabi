# Russian dictionary and word forms

The Russian words of English Wiktionary with their English meanings, and every form of the common
ones, with the stress marked. The course's word items, the Dictionary page and the reading of
Russian sentences use them.

**Licence: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), not the repository's
MIT licence.** The files in this folder may be shared and changed with credit, under the same
licence. Credit: the contributors of [English Wiktionary](https://en.wiktionary.org/), extracted by
[wiktextract](https://github.com/tatuylonen/wiktextract) and published at
<https://kaikki.org/dictionary/Russian/>. The meanings are shortened and many are rewritten here.

The importers read only the files here and make no network request. `version` in `manifest.json` is
the day the extract was downloaded.

| File                   | What it is                                                           |
| ---------------------- | -------------------------------------------------------------------- |
| `manifest.json`        | Version, licence, attribution and homepage (stored on every run)     |
| `forms.tsv.gz`         | 320,780 forms with 545,336 readings of 42,948 base words             |
| `entries.jsonl.gz`     | 57,741 entries for 56,850 words, 15,554 entries marked common        |
| `extra-entries.tsv`    | By hand: listed words that Wiktionary lacks or has only as a form    |
| `phrase-stress.tsv`    | By hand: the stress of words in phrases where two are possible       |
| `primary-meanings.tsv` | By hand: the first meanings of 1,825 entries                         |
| `build.py`             | Makes the two `.gz` files; shares its code for meanings with Spanish |

"Listed" below means in `../kelly-ru/` (9,636 words).

## Build it again

Python 3 with the `msgpack` package. It takes a few minutes the first time and a minute with
`--cache`, which keeps the parts of the extract that are used.

```bash
python3 -I packages/importers/data/wiktionary-ru/build.py \
  --wiktionary kaikki.org-dictionary-Russian.jsonl --wordfreq large_ru.msgpack.gz \
  --tatoeba rus_sentences_detailed.tsv --cache /tmp/slim.jsonl --lemma-frequencies /tmp/lf.tsv
```

wordfreq 3.1.1 and the Tatoeba sentences only choose and order the words; none of their numbers are
in the files. The build prints the counts and the listed words it has no form or entry for. The
last two options also make what `../kelly-ru/build.py` reads. The same input gives the same bytes.

## `forms.tsv.gz`

`surface<TAB>base<TAB>tags[<TAB>stressed]`, one line per reading, sorted by the bytes of the surface.
The readings of a surface are in order, most likely first. A phrase has spaces (`день рождения`).

`stressed` is the surface with an acute accent on the stressed vowel (`говори́т`). It is left out where
there is nothing to mark: one syllable, or ё. A form with ё is also in the file with е, as most
Russian texts write it; its `stressed` shows the ё (`все` read as `всё`).

A form is in the file when its base word is listed, or when it occurs in a Tatoeba sentence or at
least once in 10 million words. The first tag is a part of speech (`PARTS_OF_SPEECH` in
`packages/lang-ru/src/itemSchemas.ts`). Then:

- **Cases:** `nominative`, `genitive`, `dative`, `accusative`, `instrumental`, `prepositional`, and for
  a few words `partitive` (`ча́ю`), `locative` (`в лесу́`) and `paucal` (`два часа́`).
- **Nouns:** the case, `s` or `p`, the gender (`m`, `f`, `n`, `mf`), `animate` or `inanimate`, and
  `proper` for names.
- **Adjectives, determiners, pronouns, numbers:** the case, then `m`, `f`, `n` or `p`; `short` and `m`,
  `f`, `n` or `p`; or `comparative`.
- **Verbs:** `infinitive`; `present` or `future` with a person (`1s` to `3p`); `past` with `m`, `f`, `n` or `p`;
  `imperative` with `s` or `p`; `gerund`; `participle`, `present` or `past`, `active` or `passive`, then
  as an adjective. The aspect is last: `imperfective`, `perfective` or `both`.
- _меня_, _нему_ and the like lead to _я_, _он_; _со_, _об_, _б_ to _с_, _о_, _бы_.

## `entries.jsonl.gz`

One JSON object per line. The entries of a word are together, the most common part of speech first.

- `id`: `дом:noun`, `Россия:name`. `written`, `pos`, `spellings`: as in the course's word items.
- `stressed`: the word with its stress mark. `gender`; `animate`, `pluralOnly`, `indeclinable`: true or absent.
- `aspect`, `partners`: a verb's aspect and up to three verbs of the other aspect, with their stress.
- `forms`: listed words only, with stress, `""` where there is none. A noun has its six cases in the
  singular, then in the plural. A verb has its six persons, the past (m, f, n, p) and the imperative
  (s, p). An adjective has the nominative (m, f, n, p), the short forms (m, f, n, p) and the comparative.
- `name`: true for names. `common`: true for listed words and words used at least once in a million.
- `senses`: as in [the Spanish file](../wiktionary-es/README.md), cut and ordered in the same way.

### Words and meanings by hand

`extra-entries.tsv` holds `stressed<TAB>part of speech<TAB>how<TAB>word`. `plural` takes the plural of a
word as a word of its own (_родители_ of _родитель_), which then keeps only its singular. `like` gives a
word the endings of another (_фитнес_ like _бизнес_).

`primary-meanings.tsv` holds `written<TAB>part of speech<TAB>meanings separated by ;`. They become the
first sense. The order of a word's rows is the order of its parts of speech. A meaning of `-` marks a
part of speech as rare: the dictionary has it, the course does not teach it (_но_ as a letter).

The learner's first meaning is the first one of the first entry, so it has to be the everyday one and
short enough for a quiz option. Checked on 2026-12-23 by an AI agent (Claude), not by a person who
teaches Russian:

- **A1 and A2, and phrases Wiktionary lacks:** the first senses of every part of speech were read.
- **B1 to C2:** only first meanings that were too long or not a meaning ("passive of …") were
  rewritten. The rest are read when the units of their level are written.

## Known gaps

- 98.6% of the 7,075,887 words of Tatoeba's Russian sentences are in the file. Most of the rest are
  foreign names.
- Which reading is right in a sentence is for the language plugin; the file only gives the usual order.
- Five plural phrases (_продукты питания_) are found only in the nominative.
