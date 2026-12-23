# Authoring the ja-en content pack

This guide lets Claude or a person add a level (N4, N3, then N2 and N1) to the Japanese course by
content alone (FR-231, FR-244). Levels and sections are data in `course.yaml`; no code change is
needed. Specs: SDD section 4 (pack files) and section 10 (imports), SRS FR-226 to FR-253. If this
guide and the SRS disagree, the SRS wins. Importing a pack never writes to progress tables.

Keep this file current: a change to a pack format, a lint rule or an import step lands with its
edit here.

## Quick path for a new level

1. Add its section to `course.yaml` (see "Procedure for adding a level").
2. Run the dataset imports (the Japanese level in `LEVEL_CEILING` must be the level or higher; the default is `N1,C2`).
3. Draft units under `units/`, grammar points under `grammar/`, sentences in `sentences.yaml`.
4. `npm run manabi -- pack lint content/ja-en` until it reports `0 problem(s)`.
5. Import into a dev database, preview each lesson as an admin, then publish.

## Data sources and licences

Dataset files are downloaded by a script into git-ignored folders, never committed. The one
exception is the JLPT level lists. Each import stores the dataset version, licence and attribution
with the data (NFR-62), and the About page shows them (FR-230). The single source of truth in code
is `packages/importers/src/datasets.ts`; check there before relying on this table.

| Dataset                                       | Gives the pack                                                            | Licence      | Credit                                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------- |
| KANJIDIC2                                     | kanji items: meanings, readings, stroke counts                            | CC BY-SA 4.0 | EDRDG                                                                     |
| JMdict                                        | word items: readings, senses, parts of speech                             | CC BY-SA 4.0 | EDRDG                                                                     |
| KanjiVG                                       | stroke data for kana and kanji (drawing, animation)                       | CC BY-SA 3.0 | Ulrich Apel and contributors                                              |
| Tatoeba                                       | example sentences with translations, each credited to its source sentence | CC BY 2.0 FR | Tatoeba contributors                                                      |
| JLPT Resources, Jonathan Waller (tanos.co.uk) | which kanji and words belong to N5 to N1                                  | CC BY        | committed copy in `packages/importers/data/tanos/` (site offline, FR-233) |

Rules for what you write yourself:

- Hand-written content (grammar pages, exercises, sentences, stories) is the course owner's and
  ships under the repository licence (MIT). Never paste text from a textbook, a grammar site or an
  AI answer you cannot vouch for. Write it fresh.
- A story or sentence taken from an open source must say so in `credit` (source, licence, URL).
  Stories are never generated (FR-253).
- Share-alike data (EDRDG, KanjiVG) stays share-alike if the pack is ever published. Do not copy
  dictionary entries into authored text; use `overrides` (below), which only adjust imported data.
- Do not check dataset files, `node_modules` or build output into the pack.

## Pack structure

```text
content/ja-en/
  course.yaml                     course, sections (levels), topics
  units/<nn>-<slug>.yaml          one unit: lessons, item keys, authored exercises
  items/<type>.yaml               overrides and authored items (word.yaml today)
  grammar/<slug>.md               one grammar point: front matter + Markdown body
  sentences.yaml                  curated sentences with tiles
  stories/<slug>.yaml             graded short stories
  lists/supplementary-words.yaml  common words the level lists lack
  lists/blocked-words.yaml        words kept out of sentences and reported in authored text
```

There is no `audio/` folder: packs carry no audio (FR-227). A pack that has one fails to read.

### course.yaml

The course key, languages and plugin are fixed. `sections` are in path order; each has a `key`
(`ja-en:<level>`), a `title` and a `level` (`kana`, `N5`, `N4`, `N3`, `N2`, `N1`). A section's `level` is the ceiling for its sentences and stories. `topics` is the
topic grid (see Topics below). Copy from the real file:

```yaml
sections:
  - key: ja-en:n5-1
    title: 'N5 Part 1: First conversations'
    level: N5
topics:
  - key: ja-en:topic:colors
    title: Colors
    icon: 🎨
```

### units/<nn>-<slug>.yaml

`<nn>` is a two-digit position that sorts files into path order; the slug is lowercase `a-z0-9-`.
A unit has `key`, `section` (a section key), `title`, `status` and `lessons`. A lesson has `key`,
`type`, `title`, `status`, the keys of the new `items` it teaches, optional `refresherItems`,
optional `rounds`, and optional `exercises`. `status` is `draft` or `published`; a draft is invisible to learners and does
not count as teaching in lint's path order.

Existing units alternate a teaching lesson with its words. A lesson session needs 10 to 15 exercises (FR-041), so give a lesson at least 10 exercises' worth of
material: new items, taught items for generated exercises, or authored exercises.

### Rounds

A vocabulary, kanji or grammar lesson is played in rounds (FR-257), and the learner finishes all of
them before the next lesson opens. It has 3 unless the lesson sets `rounds` to 3, 4, 5 or 6; use
more for a hard lesson. The other lesson types have one round and take no `rounds`.

You write one list of `exercises`, not one per round. The app deals it over the rounds:
recognition (choice, match pairs, listen and choose) goes to the first ones and production (fill
the blank, word bank, typed answer) to the last. It fills each round up with generated exercises,
and mixes in items from earlier lessons after the first. A round with too few exercises of its own
borrows from the others, so 10 authored exercises in a grammar lesson work but repeat. Write 23 for
three rounds: round 1 takes 10, round 2 takes 7 and round 3 takes 6, next to 3 and 4 earlier ones.
Make about 10 of them `choice`, so round 1 is all recognition. A lesson whose point has `particles`
needs fewer: 17 is enough. The editor's preview shows the whole lesson as one session.

### Lesson types

There are six (FR-040). `items` is what the lesson teaches. Exercises are generated from the
taught items unless the type says otherwise (`lessonRecipes` in `packages/core/src/lessonSession.ts`).

| Type          | `items` hold                                              | Exercises                                                                                        |
| ------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `kana`        | `ja:kana:<char>`                                          | generated: choice, typed answer, match pairs                                                     |
| `vocabulary`  | `ja:word:<written>:<reading>`                             | generated: choice, word bank, typed answer, match pairs                                          |
| `kanji`       | `ja:kanji:<char>`                                         | generated: stroke trace, choice, typed answer, reading in context, match pairs, draw from memory |
| `grammar`     | `ja:grammar:<slug>`                                       | your authored `exercises` first, then generated particle exercises for points with `particles`   |
| `listening`   | none: it practises the unit's already-taught items by ear | generated: listen and choose, dictation, audio only                                              |
| `unit_review` | none                                                      | only your authored `exercises`: write 10 to 15                                                   |

Worked examples, copied from real N5 and kana units:

A `kana` lesson and its `vocabulary` lesson (`units/01-hiragana-1.yaml`):

```yaml
- key: ja-en:kana:hiragana-1:a
  type: kana
  title: あ い う え お
  status: published
  items: [ja:kana:あ, ja:kana:い, ja:kana:う, ja:kana:え, ja:kana:お]
- key: ja-en:kana:hiragana-1:words-1
  type: vocabulary
  title: Words 1
  status: published
  items:
    - ja:word:あお:あお
    - ja:word:あか:あか
```

A `grammar` lesson with authored exercises (`units/15-eat-drink.yaml`):

```yaml
- key: ja-en:n5:eat-drink:wo
  type: grammar
  title: を
  status: published
  items: [ja:grammar:wo]
  exercises:
    - key: pick-eat-bread
      type: choice
      payload:
        prompt: Which sentence means “I eat bread.”?
        options:
          - { text: わたしはパンへ食べます。 }
          - { text: わたしはパンの食べます。 }
          - { text: わたしはパンを食べます。 }
          - { text: わたしはパンが食べます。 }
        correct: 2
    - key: type-drink-tea
      type: fill_blank
      payload:
        prompt: The teacher drinks tea.
        before: せんせいはおちゃ
        after: 飲みます。
        accept: [{ text: を, tiles: [{ surface: を, base: を, reading: を }] }]
```

`kanji` and `listening` lessons have the same shape as above (see any N5 unit). Every
N5 unit ends with a `unit_review`; `units/40-body.yaml` is a full example.

```yaml
- { key: ja-en:n5:kanji-1:water, type: kanji, title: 水, status: draft, items: [ja:kanji:水] }
- { key: ja-en:n5:kanji-1:listen, type: listening, title: Listening, status: draft }
- key: ja-en:n5:kanji-1:review
  type: unit_review
  title: Unit review
  status: draft
  exercises: [] # write 10 to 15: sentence exercises, and `match_pairs` boards of earlier words
```

### Exercise types

An authored exercise has a `key` unique within its lesson, a `type` and a `payload`. The types are
registered in `packages/core/src/exercises/`; each file holds the payload's Zod schema, which is
the format. Lint reports a bad payload with file, line and path.

| Type id                                                                                          | File              | Use it for                                    |
| ------------------------------------------------------------------------------------------------ | ----------------- | --------------------------------------------- |
| `choice`                                                                                         | `choice.ts`       | 4 distinct options, `correct` is the index    |
| `typed_answer`                                                                                   | `typed_answer.ts` | free typed answer, `accept` list              |
| `fill_blank`                                                                                     | `fill_blank.ts`   | `before`, `after`, `accept` list              |
| `word_bank`                                                                                      | `word_bank.ts`    | build a sentence from tiles, `acceptedOrders` |
| `reorder`                                                                                        | `reorder.ts`      | put tiles in order                            |
| `conjugate`                                                                                      | `conjugate.ts`    | produce a verb or adjective form              |
| `match_pairs`, `listen_choose`, `dictation`, `stroke_trace`, `draw_memory`, `reading_in_context` | same names        | normally generated, not authored              |

The rest of this guide's "Authored exercises" section has the item key, tile and `accept` rules.

### items/word.yaml (overrides)

An imported word needs no entry. Add one only to fix what the import got wrong or to tag topics:

```yaml
- key: ja:word:あお:あお
  type: word
  overrides: { senses: [{ partsOfSpeech: [n], meanings: [blue, green] }] }
  topics: [ja-en:topic:colors]
```

A name that JMdict does not have (亮, 弘前) is written whole, with `level` and `data`, and needs no line in
`lists/supplementary-words.yaml`:

```yaml
- key: ja:word:弘前:ひろさき
  type: word
  level: N1
  data:
    written: 弘前
    reading: ひろさき
    senses: [{ partsOfSpeech: [n], meanings: ['Hirosaki (a city in Aomori Prefecture)'] }]
```

`overrides.senses` replaces the whole sense list. Listing a word here makes the pack own its
overrides, so re-import resets in-app edits to it: export first, merge, then import.

### grammar/<slug>.md

Front matter is the item's data; the body is the explanation. Real examples are `grammar/wo.md`
(a particle point with `particles`) and `grammar/wa-desu.md` (with a `formation` table). A point
that is detected in sentences before its page exists may be a stub, as in `grammar/hazu.md`:

```markdown
---
key: ja:grammar:wa-desu
level: kana
pattern: Noun は Noun です
meaning: X is Y
themes: [particles]
formation:
  - wordType: Noun
    form: X は Y です
    example: これは ほんです
---

は marks the topic, the thing you are talking about. As a particle it is read "wa", not "ha".
です ends the sentence politely and means "is" or "am".

- これは ほんです。 This is a book.
```

A stub, `grammar/hazu.md`, carries only its detection:

```yaml
key: ja:grammar:hazu
level: N4
pattern: Verb/Adjective + はず
detection:
  - [{ base: はず, pos: [名詞, 非自立] }]
```

`detection` is a list of patterns; a point is detected in a sentence when one pattern matches a run
of consecutive kuromoji-ipadic tokens. A matcher gives `surface`, `base` and/or `pos` (leading
part-of-speech tags). `related` lists keys of related points. A stub has no body, only `key`,
`level`, `pattern` and `detection`.

### sentences.yaml

Each sentence has `text`, `translation`, `reviewStatus` (`unreviewed`, `flagged`, `reviewed`),
`grammar` keys, `vocabLevel`, `grammarLevel` and `tiles`. A tile is `surface`, `base`, `reading`
and, for a word the course teaches, `item` (its key). Particles and other function words have no
`item`. A tile that is part of a highlighted pattern adds `pattern: true`.

```yaml
- text: これはほんです。
  translation: This is a book.
  reviewStatus: reviewed
  grammar: [ja:grammar:wa-desu]
  vocabLevel: kana
  grammarLevel: kana
  tiles:
    - { surface: これ, base: これ, reading: これ, item: ja:word:これ:これ }
    - { surface: は, base: は, reading: は }
    - { surface: ほん, base: ほん, reading: ほん, item: ja:word:ほん:ほん }
    - { surface: です, base: です, reading: です }
```

Every `item` key must exist in the course. A sentence whose `grammarLevel` is above its
`vocabLevel` is a challenge sentence and stays out of normal lessons (override with
`challengeOverride`). Imported Tatoeba sentences are not written here by hand: they arrive from the
import, unreviewed, with their credit. `sentences.yaml` holds the curated ones and any imported one
an author edited.

## Naming and key conventions

Keys are stable: import and export match on them, and learner progress hangs on them (DR-02). A
key never contains whitespace and is at most 200 characters. Never rename a published key; add a
new one and archive the old.

| Thing        | Key                                                                                 | Example                  |
| ------------ | ----------------------------------------------------------------------------------- | ------------------------ |
| course       | `<target>-<base>`                                                                   | `ja-en`                  |
| section      | `ja-en:<level lowercase>-<part>`, or no part when the level is one section          | `ja-en:n5-1`             |
| unit         | `ja-en:<level>:<slug>` where the slug is lowercase `a-z0-9-`, at most 60 characters | `ja-en:n5:eat-drink`     |
| lesson       | `<unit key>:<slug>`                                                                 | `ja-en:n5:eat-drink:wo`  |
| kana item    | `ja:kana:<char>`                                                                    | `ja:kana:あ`             |
| kanji item   | `ja:kanji:<char>`                                                                   | `ja:kanji:水`            |
| word item    | `ja:word:<written>:<reading>`                                                       | `ja:word:水:みず`        |
| grammar item | `ja:grammar:<slug>`                                                                 | `ja:grammar:wa-vs-ga`    |
| topic        | `ja-en:topic:<name>`                                                                | `ja-en:topic:food`       |
| story        | `ja-en:story:<slug>`                                                                | `ja-en:story:school-day` |
| exercise     | slug unique within its lesson: `pick-…`, `type-…`, `build-…` by type                | `pick-eat-bread`         |

File names: `units/<nn>-<slug>.yaml` where `<nn>` is the unit's position and the slug is the last
part of its key (`15-eat-drink.yaml`). A grammar file is `<slug>.md` for the slug in its key.
Number new units after the last one; keep one section's units contiguous.

A level may span several sections (N5 has three parts, #449). They share the `level`, and the unit
keys leave the part out, so a unit can move to another part and keep its key and its learners'
progress.

Other conventions:

- Order is teaching order. Path order is the sections in `course.yaml`, then unit files, then
  lessons. An exercise, sentence or story may use only items taught in its own lesson or an
  earlier published one (FR-048).
- Alternate: a teaching lesson for a few words, then the grammar lesson that uses them.
- Item `overrides` and `alsoAccepted` are the only way to change imported item data. Never edit
  imported values in place.
- Write a word's reading in hiragana (katakana for loanwords) in tiles and keys.
- After editing in the admin editor, `pack export` writes the pack back; commit that output.

## Style rules

Grammar explanations (`grammar/<slug>.md`):

- One idea per point. The `pattern` line is the shape (`Noun を Verb`); `meaning` is a few words.
- The body is a short paragraph or two in plain English, then 3 or so example sentences, the
  Japanese first, then the English (see `grammar/wo.md`). The product spec asks for 4 to 8 examples
  with audio, which come from tagged sentences in `sentences.yaml`.
- Say how the particle or form is read when it differs from its spelling (は is "wa").
- Compare a point with its easy-to-confuse neighbour in its own page or a `-vs-` point
  (`wa-vs-ga`, `ni-vs-de`).
- Write for a beginner: no linguistics terms without a gloss, no romaji except to show a reading.
- Space the words in examples (`わたしは パンを 食べます。`) so the learner sees the parts; the
  sentence in `sentences.yaml` itself has no spaces.
- Match the level: an N5 page uses N5 words and kana or kanji the course has taught by then.

Exercises:

- Prompts are in English (`Which sentence means “I eat bread.”?`). Use curly quotes around the
  English meaning being tested.
- A `choice` has exactly 4 distinct options with one correct answer; make the wrong ones plausible
  (the neighbouring particle), never silly or also correct.
- A `fill_blank` blanks one particle or form, and `accept` lists every right answer. If two
  particles fit, accept both or reword the prompt. Add answers from "my answer was right" reports
  through the admin tool, not by hand.
- Author two `fill_blank` exercises per grammar point: reviews pick those (FR-110).
- Prefer word-bank and choice for translation; use typed answers for kana and short words.
- Only taught items. No blocked words. Short sentences. Natural Japanese a native speaker would say.
- Do not reuse the same sentence across a lesson's exercises.

Words and sentences:

- Every sentence you write has a natural English `translation`, set `reviewStatus: reviewed` only
  after a human has read it.
- Teach words in small groups (5 to 6 per vocabulary lesson).
- Keep the kana section kana-only; add kanji by level.

## Procedure for adding a level

Example: N4. Do it on a branch `issue-<n>-<slug>`.

1. **Set the level ceiling.** Add the section to `course.yaml`:
   ```yaml
   - key: ja-en:n4
     title: N4
     level: N4
   ```
   The lists of all five levels are in `packages/importers/data/tanos/`, and `LEVEL_CEILING` in the
   API environment is `N1` by default, so every level is imported. A lower ceiling leaves out the
   levels above it.
2. **Add supplementary words.** Add common words the level lists lack to
   `lists/supplementary-words.yaml` (`level`, `written`, `reading`), then continue below.
3. **Run the imports,** in this order, on a dev database, with `DATABASE_URL` set and datasets
   downloaded (`npm run download --workspace @manabi/importers`):
   ```sh
   npm run manabi -- pack import content/ja-en --structure-only
   npm run manabi -- import kanjidic2 ja-en packages/importers/datasets/kanjidic2/kanjidic2.xml
   npm run manabi -- import level-lists ja-en
   npm run manabi -- import jmdict ja-en packages/importers/datasets/jmdict/JMdict_e
   npm run manabi -- import kanjivg ja-en packages/importers/datasets/kanjivg/kanjivg-20260714.xml
   npm run manabi -- pack import content/ja-en
   npm run manabi -- import tatoeba ja-en packages/importers/datasets/tatoeba
   ```
   (The KanjiVG file name follows `datasets.ts`.) Read the run summaries: `unmatched` words need a
   supplementary entry or a different reading, and `skippedOwned` keys belong to an authored item.
   Keep the full pack import before Tatoeba: it brings the pack's own spellings (本当 for ほんとう),
   without which several hundred sentences are dropped.
   Compare the sentences per level before and after: a new word can take sentences from an easier
   one that shares its spelling.
   Then list the words that no sentence uses, and write one for each in `sentences.yaml`:
   ```sh
   npm run manabi -- pack gaps ja-en
   ```
4. **Draft units.** For each unit, add `units/<nn>-<slug>.yaml` with `status: draft` lessons,
   alternating kana or vocabulary or kanji lessons with grammar lessons. Draft grammar pages in
   `grammar/`, tag sentences in `sentences.yaml`, and add topics if needed. Reference the level's plan
   in `content/ja-en/plan/` (the N5 plan is `content/ja-en/plan/n5.md`) for which words, kanji
   and points each unit teaches.
5. **Validate.** Run the lint (below) until it prints `0 problem(s)`. With `DATABASE_URL` set it
   also checks stroke data and imported items.
6. **Import and preview.** `npm run manabi -- pack import content/ja-en`, start `npm run dev:api`
   and `npm run dev:web`, sign in as admin, and open each lesson in Authoring, then Preview
   (`/authoring/lessons/<id>/preview`). Preview plays the real lesson player and records no
   progress. Check that a session has 10 to 15 exercises.
7. **Publish.** Set `status: published` on the lessons and units in the pack (or use Publish in the
   admin editor and `npm run manabi -- pack export content/ja-en` to write it back), lint again,
   import again, and open a PR. Publishing never touches learner progress; lessons added inside a
   completed unit do not re-lock anything.
8. **Update this guide** with anything the level needed that it did not say.

## The validation command

```sh
npm run manabi -- pack lint content/ja-en
```

It must print `0 problem(s)` and exit 0 before a pack PR merges (FR-228). Lines starting `warning:`
(for example a story's word taught only later) do not fail, and the author decides. The file checks
need no database; set `DATABASE_URL` to add the stroke and imported-item checks. Also run
`npm run typecheck`, `npm run lint` and `npm test` as for any change. In the shared dev
environment, run suites under the lock: `flock /tmp/manabi-test.lock <command>`.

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
recommendedFrom: ja-en:n5:likes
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

## Ordering a level (from the N5 reorganization, #449)

- Stagger themes: bring family, time, food, verbs and adjectives back in several units instead of
  finishing one theme before the next.
- Teach a grammar point in the unit that has the words for it, or later: ます with the first verbs,
  adjective forms with the first adjectives. Use 1 to 3 points and at most 5 kanji per unit.
- A kanji never comes before a word written with it.
- Each item is new in one lesson only, but it must come back: aim for once in the next 3 units and once
  more 5 or more units later, in exercises that focus on something else. Link it with `item`, so
  `repetition.test.ts` counts it.
- When a grammar lesson moves earlier, reread its exercise text: lint does not see untaught words there.
- A particle lesson has only 4 authored exercises, so check that `sentences.yaml` has at least 6 blanks
  for it whose words are all taught by then.

## Lessons from N5 batch 1 (units 3 to 16)

- Unit file numbers: N5 plan unit `n` is `units/<n+10>-<slug>.yaml`, since the kana units are 01 to 10. N4
  plan unit `n` is `units/<n+52>-<slug>.yaml`, and N3 plan unit `n` is `units/<n+92>-<slug>.yaml`.
- A grammar lesson without `particles` gets no generated exercises, but a session needs 10, and
  three rounds need 23 (see Rounds). Do not use `typed_answer` there: a grammar
  lesson plays only `choice`, `fill_blank`, `conjugate`, `reorder`, `word_bank` and one
  `listen_choose`, and leaves other types out without a lint error.
- Pack lint only checks items named by `item:` or a tile in an exercise. It does not check the words
  in plain exercise text, so check them by hand against the plan: use only words taught by then.
- Kana-only sentences segment badly (`がっこう` becomes `がっ`, `こう`). When writing tiles, tokenise
  each space-separated chunk of the spaced sentence on its own, then merge runs that spell a known
  kana word. A tile's `item` key uses the base form's reading (`ja:word:食べる:たべる`, not `たべます`).
- Counters (まい, ほん, にん, じ, ふん, がつ) have no word items. Teach them in the grammar page and
  use them in sentences without `item`.
- New sentences are `reviewStatus: unreviewed` until a human reads them.

## Lessons from N4 Part 1 (units 1 to 14)

- Some words of a level list are already taught in the kana units (テニス, アメリカ, ケーキ). Leave them out of the
  level's vocabulary lessons.
- A grammar lesson comes after "Words 2" and before "Words 3". Put the words its exercises need in the first
  two lessons, or lint reports them in tiles but not in plain text.
- JMdict lists every sense of a word, some of them crude or slang (息子, 草, ピザ). Read the senses of each new word
  and override the unsuitable ones in `items/word.yaml`.
- Write people's names in hiragana (たなかさん): plain exercise text has no readings to show.
- To check that an import leaves progress alone, seed a learner with the review types that `reviewFacets` gives
  each item. Otherwise the import corrects those rows, and the comparison shows a difference.
- A unit that teaches a word outside the level lists (東京) needs it in `lists/supplementary-words.yaml`, and lint
  reports the word as missing until the JMdict import has run again.

## Lessons from N3 Part 1 (units 1 to 16)

- A `match_pairs` board always has 5 pairs. To meet the repetition targets, put the words of the unit before in
  the review's boards and the words of 5 units before in the boards of the vocabulary lessons.
- In `word_bank` and `reorder`, a verb with its endings is one tile (食べました, not 食べ, まし, た), as import
  segments it. Keep phrases taught as one piece in one tile (にもかかわらず, としたら).
- Generate the units as `published` while you work on the branch: lint counts only words of published lessons as
  taught, so drafts report every word.
- A grammar point's wrong options must be wrong in Japanese, not only different: 夏でいえば is possible, 夏がいえば is not.
