# Authoring the es-en content pack

This course has no blocked words yet. Topics and stories follow the Japanese guide. Its example sentences come from Tatoeba, and
`sentences.yaml` adds one for each word that Tatoeba's import leaves without any (`manabi pack gaps
es-en` lists them). They are `unreviewed` until a fluent speaker has read them.

The pack format, lesson and exercise types, rounds, overrides, sentences and topics are the same for
every course: read [the guide of the Japanese pack](../ja-en/AUTHORING.md) first. This page holds only
what is different for Spanish. If a guide and the SRS disagree, the SRS wins.

## The Spanish of this course

- **Latin American Spanish is the standard** (#522): _ustedes_, _carro_, _computadora_, _celular_,
  _jugo_, _papa_, and the simple past for what happened today. No slang of one country.
- **Spain is explained, not drilled**: _vosotros_, _coche_, _ordenador_ and _móvil_ have their own
  unit (`spain`, in A1 Part 4). An answer in the Spanish of Spain that means the same is accepted: put it in `accept`.
- _Coger_ and _concha_ are vulgar in parts of Latin America. Teach them with that warning, and use
  _tomar_ or _agarrar_ in exercises.
- The voice uses a Latin American accent when the speech engine has one (#527).

## Levels and lists

A1 to C2, in sections of 10 to 16 units (`es-en:a1-1`, `es-en:a1-2` and so on). The words come from
ELELex, `packages/importers/data/elelex/` (**CC BY-NC-SA 4.0**: with credit, not for commercial
use). `lists/supplementary-words.yaml` adds what it lacks: numbers, days, months, phrases and words
of Latin America. A word is on one list only, and a test checks it.

`plan/<level>.md` assigns every word to one lesson and lists the grammar points. Change the plan with
the units.

## Data sources

| Dataset                      | Gives the pack                             | Licence         |
| ---------------------------- | ------------------------------------------ | --------------- |
| ELELex (CEFRLex, UCLouvain)  | the words of A1 to C2                      | CC BY-NC-SA 4.0 |
| Wiktionary, by way of Kaikki | meanings, parts of speech, every word form | CC BY-SA 4.0    |
| Tatoeba                      | example sentences with translations        | CC BY 2.0 FR    |

All three have their notice next to the data and on the About page. The Plan Curricular del
Instituto Cervantes is all rights reserved: use it to check the level of a grammar point, and copy
no text or example.

## Items

- Word: `es:word:<word>`, a space written `_` (`es:word:por_favor`). It is the dictionary form: the
  infinitive, or the masculine singular. A form with a list entry of its own (_madre_, _ella_) is a
  word; _hermana_ is on the card of _hermano_.
- Grammar: `es:grammar:<slug>`. The slugs `present-regular`, `present-progressive`,
  `preterite-regular`, `imperfect`, `present-perfect`, `commands-tu`, `future`, `conditional`,
  `present-subjunctive` and `imperfect-subjunctive` are the pages of the conjugation mode
  (`packages/lang-es/src/conjugationMode.ts`), so keep them.
- `items/word.yaml` puts the meanings a learner needs first. A new `senses` replaces the whole list.
- `detection` uses the tags of the Spanish word splitter (`pos: [verb, infinitive]`, `[verb, gerund]`,
  `[verb, preterite, 1s]`). Detect only what is new on the page: a sentence with a point above the
  level of its words stays out of normal lessons, so a pattern for something taught earlier (any
  preterite, on a B2 page about telling stories) would take easy sentences away from beginners.

## Exercises

- Only words and grammar taught by then, names apart.
- Tiles carry the words they show (`tiles[].item`), so that answers count towards their review.
  Tiles are lower case, names apart, and have no punctuation, so that none gives the order away.
  Accept every natural order, since Spanish has many (_Hoy estoy en casa. Estoy en casa hoy._).
- Say in the prompt what English hides: “(to a friend)”, “(polite)”, “(a woman)”.
- A grammar lesson has at least 23 exercises, of which about 10 `choice`. A unit review has 10 to 15, with
  boards of the unit before. Every word comes back within 3 units and again 5 or more units later.
  `apps/api/src/modules/content/repetition.test.ts` checks all of this.
