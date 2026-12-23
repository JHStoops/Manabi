# Authoring the ru-en content pack

This course has no topics, stories, blocked words or written example sentences yet. Its example
sentences come from Tatoeba.

The pack format, lesson and exercise types, rounds, overrides, sentences and topics are the same for
every course: read [the guide of the Japanese pack](../ja-en/AUTHORING.md) first. This page holds only
what is different for Russian. If a guide and the SRS disagree, the SRS wins.

## Stress marks

- Write the stress (U+0301 after the vowel) on every word of two or more syllables that a learner
  sees: options, prompts, blanks, forms, pages. A word with ё needs none. Write ё, never е for it.
- In an exercise with tiles the `text` and the `surface` of a tile have no mark, and its `reading` has it:
  the app draws it on the letters, and a learner can turn that off in the profile.
- An answer never needs a mark or the dots of ё, so accept the marked form only once.
- Mind the pairs: _до́ма_ (at home) and _дома́_ (houses), _за́мок_ and _замо́к_, _стои́т_ and _сто́ит_.

## Levels and lists

A1 to C2, in sections of 10 to 13 units (`ru-en:a1-1`, `ru-en:a1-2` and so on). The words come from the
Kelly list, `packages/importers/data/kelly-ru/` (**CC BY-NC-SA 4.0: with credit, not for commercial
use**). `lists/supplementary-words.yaml` adds what it lacks. A word is on one list only, and a test
checks it. `plan/<level>.md` assigns every word to one lesson and lists the grammar points.

## Items

- Word: `ru:word:<word>`, a space written `_` (`ru:word:до_свидания`), without a stress mark. It is
  the dictionary form: the infinitive, or the masculine singular. Each verb of a pair is a word.
- Grammar: `ru:grammar:<slug>`. The practice modes for cases and verbs name these pages, so keep them:
  `prepositional-singular`, `accusative-singular`, `genitive-singular`, `dative-singular`,
  `instrumental-singular`, `plural-nouns`, `genitive-plural`, `plural-cases`, `adjective-agreement`,
  `present-tense`, `past-tense`, `future-perfective`, `imperative`.
- `detection` uses the tags of the Russian word splitter: `pos: [noun, prepositional, s]`,
  `[verb, present, 1s]`, `[verb, past, f]`.

## Exercises

- Only words and grammar taught by then, names apart.
- Word order is free: list every order a Russian would write for a sentence built from tiles.
- Say in the prompt what English leaves open: "(to a friend)", "(polite)", "(a woman)".
- A wrong option must be wrong in every reading, not only less usual.
