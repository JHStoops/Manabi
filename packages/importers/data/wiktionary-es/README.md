# Spanish dictionary and word forms

The Spanish words of English Wiktionary with their English meanings, and every form of the common
ones. The course's word items, the Dictionary page and the reading of Spanish sentences use them.

**Licence: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), not the repository's
MIT licence.** The files in this folder may be shared and changed with credit, under the same
licence. Credit: the contributors of [English Wiktionary](https://en.wiktionary.org/), extracted by
[wiktextract](https://github.com/tatuylonen/wiktextract) and published at
<https://kaikki.org/dictionary/Spanish/>. The meanings are shortened and many are rewritten here.

The importers read only the files here and make no network request. `version` in `manifest.json` is
the day the extract was downloaded.

| File                   | What it is                                                         |
| ---------------------- | ------------------------------------------------------------------ |
| `manifest.json`        | Version, licence, attribution and homepage (stored on every run)   |
| `forms.tsv.gz`         | 442,671 forms with 481,702 readings of 37,012 base words           |
| `entries.jsonl.gz`     | 108,074 entries for 99,112 words, 18,970 entries marked common     |
| `extra-words.tsv`      | By hand: words to treat as listed that the level lists do not have |
| `first-readings.tsv`   | By hand: the order of readings where the counts give the wrong one |
| `primary-meanings.tsv` | By hand: the first meanings of 4,327 entries                       |
| `build.py`             | Makes the two `.gz` files                                          |

"Listed" below means in `../elelex/` (7,461 words) or in `extra-words.tsv` (88).

## Build it again

Python 3 with no packages. It takes a few minutes the first time and half a minute with `--cache`,
which keeps the parts of the extract that are used.

```bash
python3 -I packages/importers/data/wiktionary-es/build.py \
  --wiktionary kaikki.org-dictionary-Spanish.jsonl --elelex ELELex.tsv \
  --wordfreq large_es.msgpack.gz --tatoeba spa_sentences_detailed.tsv --cache /tmp/slim.jsonl
```

ELELex, wordfreq 3.1.1 and the Tatoeba sentences only choose and order the words; none of their
numbers are in the files. The build prints the counts, listed words it has no form or entry for
(there must be none), and rows of `primary-meanings.tsv` that fit no entry. The same input gives
the same bytes.

## `forms.tsv.gz`

`surface<TAB>base<TAB>tags`, one line per reading, sorted by the bytes of the surface. The readings
of a surface are in order, most likely first. A phrase has spaces (`a través de`).

A form is in the file when its base word is listed, or when it occurs in a Tatoeba sentence or at
least once in 10 million words. The first tag is a part of speech (`PARTS_OF_SPEECH` in
`packages/lang-es/src/itemSchemas.ts`). Then:

- **Nouns:** `m`, `f` or `mf`, then `s` or `p`. Names have `proper` after `noun`. The feminine of a
  noun leads to the masculine (`gata` to `gato`), unless it is listed itself (`hermana`).
- **Adjectives, determiners, pronouns:** `m`, `f` or `mf`, then `s` or `p`, then `article`,
  `object`, `subject`, `possessive`, `demonstrative` or `superlative`. One that never changes may have no
  gender or number.
- **Verbs:** `infinitive`, `gerund`, `participle` (with gender and number), or a tense and mood and
  a person: `present`, `imperfect`, `preterite`, `future`, `conditional`, `subjunctive-present`,
  `subjunctive-imperfect`, `subjunctive-future`, `imperative`; `1s` to `3p`, with `vos` after the
  person for the forms of _vos_ (_usted_ takes `3s`). Pronouns joined to the end are the last tag: `+lo`, `+me+lo`.
- `diminutive` and `augmentative` come last.
- `del` and `al` are read as `de` and `a` with `preposition article`.

Pronouns joined to a verb: all of the usual combinations for the listed verbs, with the written
accent put in by rule; for other verbs, only those that occur in the texts above.

## `entries.jsonl.gz`

One JSON object per line. The entries of a word are together, the most common part of speech first.

- `id`: `casa:noun:f`, `hablar:verb`, `España:name:f`. It does not change from build to build unless
  Wiktionary changes the part of speech or gender.
- `written`, `pos`, `gender`, `feminine`, `plural`, `pluralOnly`, `spellings`: as in the course's word items.
- `name`: true for names. `common`: true for listed words, words ELELex has and words used at least once in a million.
- `senses`: at most 8 (and 2 crude ones), each with at most 4 `meanings`; `labels` when it is not general Spanish
  (`Mexico`, `slang`); `crude` when Wiktionary marks it vulgar, derogatory or offensive.

A Wiktionary definition is cut at its commas, loses its notes in brackets and its notes on use (“used after…”), and keeps only the parts
that read as a meaning. General senses come before regional and slang ones, then old ones, then
crude ones, of which at most two are kept beside the 8. Old and rare senses are dropped when the word has any other. An "alternative form of"
entry is a spelling of its word, not an entry of its own. A noun that is masculine or feminine with
the same meaning (_el mar_, _la mar_) gets one gender, the first that Wiktionary gives; _sartén_ and _radio_ are feminine.

### Meanings by hand

`primary-meanings.tsv` holds `written<TAB>part of speech[ gender]<TAB>meanings separated by ;`. They
become the first sense, in place of the same words further down. The order of a word's rows is the
order of its parts of speech. A row for a part of speech that Wiktionary lacks makes an entry.

The learner's first meaning is the first one of the first entry, so it has to be the everyday one,
in Latin American usage, and short enough for a quiz option. Checked on 2026-12-23 by an AI agent
(Claude), not by a person who teaches Spanish:

- **A1, A2 and `extra-words.tsv`:** the first senses of every part of speech were read. 1,721 of the
  2,927 words got meanings by hand.
- **B1 to C2:** the first senses of the first part of speech were read for all 4,534 words. 2,407 got
  meanings by hand. Their other parts of speech were not read.
- **Not read:** the later senses, and all words that are not listed.
- No listed word has a first meaning longer than 30 characters, and none starts with a crude one.

_coger_ is given as "to take, to catch". In much of Latin America it is a vulgar word for sex, where
people say _tomar_ or _agarrar_ instead; the dictionary has that sense marked as crude. Teach the word with that note. The same goes for
_concha_ (shell), which is vulgar in Argentina, Uruguay and Chile.

## Checks of the forms

- 3,237,647 words of Tatoeba's Spanish sentences: 97.8% are in the file. Most of the rest are
  foreign names (_Tom_ alone is half).
- The joined pronouns made by rule were compared with Wiktionary's tables for 2,501 verbs: 264,932
  spellings are the same and 736 differ, because a verb has two forms. Forms with _nosotros_ and _os_ (5,012) are left out.

## Known gaps

- A word that Wiktionary has only as a form of another word takes that word's meanings.
- Which reading is right in a sentence is for the language plugin; the file only gives the usual order.
