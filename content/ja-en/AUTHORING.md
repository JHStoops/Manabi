# Authoring the ja-en content pack

Placeholder. This document will describe:

- Data sources and their licences
- Pack structure, with worked examples (`course.yaml`, `units/`, `items/`, `grammar/`, `lists/`)
- Conventions (ids, naming, ordering, glosses)
- The procedure for adding a level
- The validation command

Importing a pack never writes to progress tables.

`lists/supplementary-words.yaml` holds common words the JLPT level lists lack (FR-234). They
count as level-list words, so after changing it import the pack, then re-run the JMdict and
Tatoeba imports to add their word items and the sentences they unblock.

## Authored exercises

A lesson in `units/<nn>-<slug>.yaml` lists its hand-written exercises under `exercises`, in the
order they are shown. Each has a `key` unique within the lesson, a `type` from the exercise
registry (`packages/core/src/exercises`) and a `payload` in that type's payload shape, with two
differences:

- Items are named by stable key, `item: <key>`, where the stored payload has `itemId`. A raw
  `itemId` is an error, since ids differ between databases.
- Answers in an `accept` list (`typed_answer`, `fill_blank`, `conjugate`) may leave out `tiles`: import
  segments the text. Once stored, those tiles are kept on re-import for as long as the text stays
  the same, so tiles edited after import are not overwritten. Every other answer text
  (`word_bank`, `reorder`) must have its tiles written, because `acceptedOrders` index them.
  Tiles written in the pack are stored as written.

```yaml
lessons:
  - key: ja-en:n5:ordering:words
    type: vocabulary
    title: Drinks
    items: [ja:word:水:みず]
    exercises:
      - key: build-water
        type: word_bank
        payload:
          prompt: Water
          answer:
            text: 水
            tiles: [{ surface: 水, base: 水, reading: みず, item: ja:word:水:みず }]
          distractors: [{ surface: 火, base: 火, reading: ひ }]
          acceptedOrders: [[0]]
      - key: type-water
        type: typed_answer
        payload:
          prompt: water
          answerLanguage: target
          accept: [{ text: 水 }]
```

A lesson may also list `refresherItems`: keys of items taught in earlier lessons to show again on
a refresher card (FR-041), in order. They are not taught by the lesson. Lint reports one that no
earlier published lesson teaches.

Re-import updates an exercise in place by its key. An exercise removed from the pack is archived,
not deleted, and comes back if its key returns. Export writes every exercise with its tiles.
`npm run manabi -- pack lint content/ja-en` reports invalid payloads with file, line and path. It
also reports any item an exercise names (its tiles included) that is not taught in the same lesson
or an earlier one on the path (FR-048). Path order is the sections in `course.yaml`, then the unit
files within each section, then lessons, and an earlier lesson counts only once it and its unit are
published. Any word from `lists/blocked-words.yaml` in an exercise's tiles or text (prompts,
options, answer text) is reported too, with the text segmented as import does (FR-237).

## Particle grammar points

A grammar point in `grammar/<slug>.md` may name the particles it drills under `particles` in its
front matter (FR-091). Its grammar lesson then gets generated exercises on top of the authored
ones: a choice among particles (EX-01) or fill the blank (EX-05), alternating over the blanks in
the sentences of `sentences.yaml` tagged with the point (`grammar`), so each blank is asked once.
Reviews generate none, so author fill the blank exercises in the lesson for reviews to ask
(FR-110). A blank is a tile with no
`item` whose surface is in `blank`. The choice offers the blanked particle, the point's other
`blank` particles, then its `distractors`, 4 in all, so list at least 4 particles between the two
lists. A distractor must be wrong in every tagged sentence. List under `ambiguous` the text of
each tagged sentence where another offered particle would also fit its translation; it is never
blanked, but still shows as an example. A point without `particles` gets authored exercises only.

```yaml
key: ja:grammar:he-vs-ni
level: N5
pattern: Place へ／に 行きます
themes: [particles]
particles:
  blank: [へ, に]
  distractors: [を, の]
  ambiguous: [わたしはがっこうへ行きます。]
```

A lesson session needs 10 exercises, so give each particle lesson enough tagged sentences whose
items are all taught by then: every blank makes two exercises.

## Topics

`course.yaml` lists the course's topics under `topics`, in the order the topic grid shows them
(FR-245). Each has a `key` (`ja-en:topic:<name>`), a `title` and an `icon` (an emoji). A word item
names its topics in `topics`, a list of topic keys, in `items/word.yaml`; an imported word that
needs no other edit gets an entry with only `key`, `type` and `topics`. A word can belong to
several topics. Import replaces the tags of every item the pack lists, and leaves the tags of
items it does not list (set in the item editor, FR-221) alone. A topic dropped from `course.yaml`
is archived. Listing an imported word in `items/word.yaml`, even only for `topics`, makes the pack
own its overrides: re-import resets in-app edits to that word (FR-221), so export first and merge
before importing. The lint reports a topic key that `course.yaml` does not list. Tags are content:
import never writes progress.

## Recordings

Packs carry no audio (FR-227). An admin uploads a recording for a word or sentence in the app
(FR-132); it stays on the server, and pack import and export never touch it. A pack that still has
an `audio/` folder fails to read, so remove the folder.

## Stories

`stories/<slug>.yaml` holds one graded short story for reading practice (FR-253), one file per
story. Stories are written by the course owner or openly licensed, never generated.

- `key`: `ja-en:story:<slug>`.
- `title`, and an optional `icon` (an emoji) shown beside it in the Stories list.
- `recommendedFrom`: the key of the unit after which the story fits. Nothing is locked: a learner
  who has not finished that unit can still read the story, after a short note they can dismiss.
  The story's level is the level of that unit's section, and the Stories list is in path order of
  these units.
- `credit`: `source` (who wrote it, or where it comes from), `licence` and an optional `url`, shown
  on the About page (FR-230). The owner's own stories use
  `source: Written for Manabi by the course owner` and `licence: MIT` (the repository licence).
- `paragraphs`: a list of paragraphs, each a list of sentences in reading order. A sentence has
  `text`, `translation`, `tiles` and optional `grammar` keys, written as in `sentences.yaml`
  (DR-12), so tap-to-define, furigana and audio work. Tiles you write are stored as written; tiles
  edited later in the sentence editor are kept on re-import. A sentence appears once per story.
- `questions` (optional, at most 5): comprehension questions, each a `prompt`, the right `answer`
  and 3 `wrong` options, all different. The app shuffles the options into a multiple-choice
  question.

```yaml
key: ja-en:story:my-cat
title: My cat
icon: 🐈
recommendedFrom: ja-en:n5:particles-1
credit:
  source: Written for Manabi by the course owner
  licence: MIT
paragraphs:
  - - text: わたしはねこが好きです。
      translation: I like cats.
      grammar: [ja:grammar:wa-vs-ga]
      tiles:
        - { surface: わたし, base: わたし, reading: わたし, item: ja:word:わたし:わたし }
        - { surface: は, base: は, reading: は }
        - { surface: ねこ, base: ねこ, reading: ねこ, item: ja:word:ねこ:ねこ }
        - { surface: が, base: が, reading: が }
        - { surface: 好き, base: 好き, reading: すき, item: ja:word:好き:すき }
        - { surface: です, base: です, reading: です }
    - text: ねこはミルクを飲みます。
      translation: The cat drinks milk.
      grammar: [ja:grammar:wo]
      tiles:
        - { surface: ねこ, base: ねこ, reading: ねこ, item: ja:word:ねこ:ねこ }
        - { surface: は, base: は, reading: は }
        - { surface: ミルク, base: ミルク, reading: ミルク, item: ja:word:ミルク:ミルク }
        - { surface: を, base: を, reading: を }
        - { surface: 飲みます, base: 飲む, reading: のみます, item: ja:word:飲む:のむ }
questions:
  - prompt: What does the cat drink?
    answer: Milk
    wrong: [Water, Tea, Juice]
```

Story sentences are used only in their story: never in lessons, challenges or library examples,
and export writes them back to their story file, not to `sentences.yaml`. A story dropped from the
pack is archived with its sentences. Import never writes progress, so learners' reading positions
survive any re-import.

The lint checks story files like `sentences.yaml` (unknown item keys, blocked words, a reading for
audio), reports an unknown `recommendedFrom` unit, and warns, without failing, about a tiled word
or a grammar point that no published lesson teaches by the end of the recommended unit (in path
order). The author decides whether to keep it.
