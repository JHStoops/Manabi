# 2. Product Spec — Manabi

Source: https://claude.ai/artifact/QG8kuxZRFkwdbEmnLXPBq1, exported 2026-11-11

## 1. Scope

This spec describes what a learner and an admin see and do in Manabi v1, and the rules behind it. It turns the PRD's requirements (PR-n) into concrete behavior; the Software Design Document then decides how to build it.

Behavior is described for Japanese. Anything marked *language-specific* comes from the Japanese language plugin and would differ or be absent for another language.

## 2. App map

> Diagram: app map · 5 learner tabs plus the admin area. See the live document.

The five tabs sit in a bottom bar on phones and a side rail on wider screens. The Learn tab opens on **Today** (daily goal, streak, the next lesson, reviews due and the next stretch of the path); "See the whole path" opens the path itself on its own page. The lesson player and review session open full screen and hide the tabs until finished. The admin area appears as a sixth entry only for admins.

## 3. Course structure

A course is a path of sections, units and lessons built from reusable learning items (PR-1, PR-2).

| Level | What it is | Japanese example |
| --- | --- | --- |
| Course | One target language taught from one base language | Japanese for English speakers |
| Section | A stage of the course with its own color band on the path | Kana, N5 parts 1 to 3, N4 parts 1 to 3, N3 parts 1 to 5, N2 parts 1 to 5, N1 parts 1 to 6: a level can span several sections |
| Unit | A themed group of 4 to 8 lessons ending in a unit review | "Food and ordering" |
| Lesson | One sitting of 10 to 15 exercises, 3 to 7 minutes | "Counting dishes" |
| Item | The thing being learned; shared across lessons, reviews and reference pages | A kana, a kanji, a word, a grammar point |

**Lesson types**

| Type | Teaches | Path icon color | Typical exercises |
| --- | --- | --- | --- |
| Kana | Hiragana or katakana in groups of 5 | Section color | Recognize, type romaji, trace, draw |
| Vocabulary | 5 to 7 new words | Blue | Choice, match pairs, word bank, listening |
| Kanji | 3 to 5 new kanji and the words that use them | Purple | Meaning, reading, stroke trace, draw |
| Grammar | One grammar point | Green | Fill the blank, reorder, conjugate, word bank |
| Listening | No new items; audio only | Orange | Listen and choose, dictation |
| Unit review | Mix of everything in the unit | Gold | All types |

**Rules**

- Lessons in a unit unlock in order; the next unit unlocks when every lesson in the current one is complete.
- A typical unit interleaves types: two vocabulary, one kanji, one grammar, one listening, then the unit review.
- The path shows one section at a time: the one the learner is working on is open, the others show only their title band. Tapping a band opens that section instead, also a finished or locked one.
- Each unit has a "test out" (20 exercises, pass at 85%) that completes it without lessons (PR-5).
- An open section with two or more units left has a "test out" too: 40 exercises across those units, pass at 85%, which completes them all. Its items then enter reviews, spread by the daily review limit.
- Updating a course's content (for example adding N4 units to a course that had kana and N5) never resets or changes progress: completed lessons and units stay completed, review stages, XP, level and streak are untouched, and a lesson later added inside a finished unit appears as new without re-locking anything.
- Vocabulary, kanji and grammar lessons are played in rounds, 3 by default and up to 6. The first round shows the teaching cards and asks for recognition; the rounds between mix recognition and production; the last asks for production. Every round after the first also brings back items from earlier lessons. All rounds must be done to finish the lesson and open the next one. The path shows how many are done, and the results screen of a round offers the next one. Kana lessons, listening lessons and unit reviews have a single round.
- Completed lessons can be replayed for practice, as a single session, at reduced XP.
- Lessons use only sentences whose words and grammar are at or below the section's level. Sentences whose words fit but whose grammar is one level higher are "challenge" sentences.
- A completed unit offers an optional **Challenge**: one extra lesson-style session built from the unit's challenge sentences, with the same exercises and feedback, 50% more XP than a lesson (replay XP after the first time), and answers counting toward due reviews. It is not offered when the unit has fewer than 5 challenge sentences, and nothing waits on it.
- Every exercise uses only items already taught in this or an earlier lesson, plus the lesson's new items.

**Study by topic** (PR-30)

The path stays the main way through a course. Alongside it, the Library tab has "Study by topic": a grid of the course's topics (colors, numbers, body parts, food, shopping, travel, family, weather, time and dates, and so on), each with its icon and how many of its words the learner has learned. A topic's page lists its words with their stages and a "Practise" button that starts a 10-exercise session on up to five of the topic's words, due ones first. Nothing is locked: words the path has not reached yet are practised too, each after its teaching card, and the session starts with a short, friendly note the learner can dismiss, such as "Some words here are beyond where you are on your path (the first is taught in N4, Shopping). Go ahead if you're curious!" The session earns drill XP. A word's review stage moves only when that word is due, as in a unit challenge; practising a word the learner has not learned never adds it to reviews and never completes a path lesson. Topics come from the content pack: it lists the topics, and authors tag words with them (a word can be in several). The item editor can change the tags.

**Listening practice** (PR-51)

Under Practice in the Library, a learner can practise listening on their own. They pick one or more of the course's levels (their current level is ticked; higher levels are allowed) and hear words and sentences with the text hidden until they answer, with a slow replay button. A session is 10 listen-and-choose and dictation exercises. Words the learner has not learned yet get their teaching card first, and a short note, which can be dismissed, says when the session goes beyond where they are on the path. Nothing is locked. Practising earns drill XP and counts as a review answer only for items that are due; it never adds items to reviews or completes path lessons. It plays the server's clips, or the device voice when no clip can be served. Speaking practice is not part of it.

**Study lists** (PR-32)

A learner can keep their own named study lists, such as "Trip to Kyoto", "Work words" or "Tricky kanji", in the Library tab. Lists are private and belong to one course. They hold any of the course's words, kanji, kana and grammar points, added with an "Add to list" button on the word card from tap-to-define, on word, kanji and kana pages, in the vocabulary list and on lesson results; it offers the learner's lists plus "New list…". A list's page shows its items with their stages; an item not learned yet shows "not yet learned" and where the path teaches it (level, unit and lesson). Lists can be renamed and deleted, and items removed. A learner can keep up to 50 lists per course and 2,000 items in a list. A "Practise" button starts a 10-exercise session on up to five of the list's learned items, due ones first. List practice never teaches: items not learned yet are left out, there are no teaching cards, and it never adds items to reviews or completes path lessons. The session earns drill XP, and an item's review stage moves only when that item is due. A list with no learned items cannot be practised yet. Lists are part of the progress export and are deleted with the account.

**Stories** (PR-23)

The Library tab has a "Stories" section: short graded stories for reading practice, written by the course owner or openly licensed, never generated. The list groups stories by level in path order, each with its icon, title and how far the learner has read ("Read" once finished). Each story fits after a path unit. Nothing is locked: a story whose unit the learner has not finished is listed with a "beyond your path" mark, and opening it shows a short, friendly note the learner can dismiss, such as "This story is beyond where you are on your path (recommended from N5, Particles 1). Go ahead if you're curious!"

The reader shows one sentence at a time (next and back) or the whole story as paragraphs; the learner can switch at any time. Every word and phrase is tappable for its meaning, with phrases preferred (tap-to-define), and the word card's "Add to list" puts a word in a study list. Furigana follow the learner's setting. Each sentence has "Show translation", play and slow play (the server clip, or the device voice when there is none). The furthest point read is saved on the server, so the story reopens there on any device; a finished story reopens at the start.

After the last sentence, a story with comprehension questions offers them: 1 to 5 multiple-choice questions, played like a short lesson with the same feedback. Answering earns drill XP. Reading and answering never add words to reviews, never move a review stage and never complete path lessons. The About page lists each story's source and licence.

Stories come from the content pack (`stories/` folder), with their sentences tiled like other course sentences. Story sentences are only used in their story, never in lessons, challenges or library examples. The pack lint warns about words and grammar a story uses that the path has not taught by its recommended unit; the author decides whether to keep them.

## 4. Lesson flow and exercise types

A lesson teaches its items on teaching cards, drills them, repeats whatever was missed, and ends on a results screen (PR-3, PR-4). Lessons do not always teach new items: repetition matters, so a lesson can also bring back cards for items taught earlier.

1. **Intro.** Lesson title, type and the items it will teach.
2. **Teaching cards.** One card per new item, plus cards that re-present items from earlier lessons: the item, reading, meaning, audio, one example. Grammar lessons show the explanation summary. No answer required. Cards can come upfront or between exercises (as in the kanji flow, section 5); a lesson can show up to 3 cards for every 5 to 7 exercises.
3. **Exercises.** 10 to 15, one per screen, with a progress bar. Check button, then a feedback bar. Correct: green with a short confirmation. Wrong the first time: an amber "not quite, try once more" bar that does not reveal the answer, and the learner answers again straight away. Wrong the second time: red with the correct answer and a one-line reason, and the exercise is marked incorrect. An answer fixed on the second try counts as correct. Match pairs and drawing exercises already allow retries and are unchanged.
4. **Retry round.** Missed exercises return at the end until answered correctly.
5. **Results.** XP earned, accuracy, new items added to reviews, streak update, and any achievement unlocked.

Leaving mid-lesson saves every answer for 24 hours: coming back, also after a refresh, says how many exercises are done and goes on with the next one. The same holds for challenges and every kind of practice (a test-out: for one hour). A "my answer should be accepted" button on the feedback bar files a report for the author.

**Exercise catalog**

| ID | Exercise | The learner | Answer check |
| --- | --- | --- | --- |
| EX-01 | Multiple choice | Picks the meaning, reading or item from 4 options | Exact |
| EX-02 | Match pairs | Pairs 5 items with meanings or readings | Exact |
| EX-03 | Word bank | Builds a translation by tapping word tiles in order | Any accepted tile order |
| EX-04 | Typed answer | Types a meaning in English or a reading in kana | Accept list, normalized |
| EX-05 | Fill the blank | Chooses or types the missing particle or word in a sentence | Accept list |
| EX-06 | Reorder | Drags sentence chunks into the right order | Any accepted order |
| EX-07 | Listen and choose | Hears audio, picks what was said or what it means | Exact |
| EX-08 | Dictation | Hears audio, types it in kana | Normalized kana match |
| EX-09 | Reading in context | Picks the right reading of a kanji inside a given word | Exact |
| EX-10 | Conjugate | Types a requested form (for example te-form of a verb) | Normalized kana or kanji match |
| EX-11 | Stroke trace | Traces each stroke over a guide in order | Stroke order and direction |
| EX-12 | Draw from memory | Draws the character with no guide, given meaning or reading | Stroke count, order and rough shape; hint after 2 misses |
| EX-13 | Pick the part | Picks the right part of a word, shown with the parts that can be picked as buttons (for example the stressed vowel) | Exact; either part where the language allows two |

**Answer checking rules** (*language-specific*)

- English answers ignore case, punctuation, extra spaces and leading "to" or articles; one-letter typos are accepted with a "watch your spelling" note.
- Japanese answers treat hiragana and katakana input as written, convert typed romaji to kana, and accept the kanji or kana spelling of the same word unless the exercise is testing the kanji. The particles は, を and へ may also be typed as they are said (wa/わ, o/お, e/え).
- Every typed exercise carries an accept list that authors can extend from learner reports.
- Distractors in choice exercises come from items of the same type and level, preferring look-alike kana and kanji.

## 5. Kanji experience

Kanji get their own lessons, their own reference pages and two review facets each, meaning and reading (PR-10 to PR-15). *Language-specific: enabled for languages whose plugin declares a logographic script.*

**Kanji detail page**

| Block | Content |
| --- | --- |
| Header | The kanji large, primary meaning, JLPT level, stroke count, the learner's review stage |
| Stroke order | Animation with play, step and replay; a "practice drawing" button |
| Meanings | All English meanings, primary first |
| Readings | On readings and kun readings (with okurigana marked); the reading taught first is highlighted |
| Components | Radical and component parts; the radical opens its component page (Study by component), a part that is a course kanji opens that kanji |
| Words | Course words using this kanji, with reading, meaning, audio and the learner's stage; taught words first |
| Sentences | Up to 5 example sentences containing those words |
| My note | Free-text mnemonic or note, private to the learner |

**Kanji lesson flow**

1. Teaching card: kanji, meaning, stroke animation.
2. Stroke trace (EX-11).
3. Meaning exercises (EX-01, EX-04).
4. Teaching card: main reading and 1 to 3 words that use it.
5. Reading exercises (EX-09, EX-04) and word exercises (EX-01, EX-02).
6. Draw from memory (EX-12) for each kanji before the lesson ends.

**Drawing canvas**

- Square canvas with a faint grid; works with finger, stylus or mouse.
- Trace mode shows the next stroke as a guide; a stroke that starts at the wrong end or in the wrong order shakes and is discarded.
- Memory mode shows no guide; after 2 failed attempts at a stroke the guide flashes once.
- Tolerance is forgiving: stroke order, direction and approximate position count, neatness does not.
- Learners who cannot or prefer not to draw can turn drawing exercises off in settings; they are replaced by recognition exercises. "Can't draw now" on a drawing exercise skips the drawing in that lesson only; a skipped drawing counts neither for nor against the learner.

**Kanji library**

A grid of every kanji in the course, colored by the learner's stage. Filters: level, stroke count, radical, stage (not started, learning, strong, mastered). Search by kanji, meaning or reading. The same stroke animation, trace and draw features apply to kana. With a radical filter set, a link opens that component's page.

**Study by component** (PR-14)

Kanji that share a component look alike and often share a meaning: 海, 池, 泳 and 決 all carry 氵 (water); 林, 森 and 校 carry 木 (tree). Knowing the family helps a learner tell its members apart and guess new meanings. The Library has "Study by component": a grid of the course's components shared by at least two of its kanji, largest family first, each shown with its name and meaning ("水 さんずい: water") and how many of its kanji the learner has learned. A component's page lists its family (the course's kanji with that component; archived kanji left out) with each kanji's meaning, level and stage, and a "Practise" button. Practice is a 10-exercise session on up to five of the family's kanji, due ones first, with exercises that contrast look-alikes: choice exercises take the other members as distractors ("Which kanji means 'pond'?" with 池, 海, 泳). Nothing is locked: kanji the learner has not learned get their teaching card first, and a short note they can dismiss says where the path teaches them. The session earns drill XP; a kanji's review stage moves only when it is due, and practising never adds review entries or completes path lessons. The component page is reached from the kanji detail page's radical and from the kanji library's radical filter. Components come from the imported radical data (KANJIDIC2), and their names and meanings from the language plugin, so the feature exists only for languages with character study.

## 6. Grammar experience

Every grammar point is a hand-authored item with a reference page, a dedicated lesson and its own reviews (PR-20 to PR-23).

**Grammar point page**

| Block | Content |
| --- | --- |
| Header | The pattern (for example "Verb-te + kudasai"), a one-line meaning, level, the learner's stage |
| Formation | How to build it, as a small table of word type and form, with a worked example for each row |
| Explanation | 2 to 5 short paragraphs on meaning, nuance, politeness and common mistakes |
| Examples | 4 to 8 sentences with audio, furigana and English; the pattern is highlighted in each |
| Related | Links to similar or contrasting points ("compare with...") |

Tapping any word in an example opens a small card with its reading and meaning, and a link to its page if the word is in the course.

**Grammar lesson flow**

1. Teaching cards: the pattern and meaning, then the formation table, then two examples.
2. Recognition: choose the sentence that uses the pattern correctly (EX-01).
3. Formation: fill the blank and conjugate (EX-05, EX-10).
4. Production: reorder and word bank translation (EX-06, EX-03).
5. One listening exercise using the pattern (EX-07).

A particle point (Japanese: は vs が, を, に vs で, and so on) is a short grammar lesson on the path: a teaching card with the explanation and 2 or 3 examples, then its authored exercises plus generated ones. The generator blanks the point's particles in the course sentences tagged with the point and asks for them, typed (EX-05) or chosen among particles (EX-01). The author flags sentences where another of the offered particles would also be right, and those are never blanked.

**Grammar reference**

A list of all grammar points grouped by level and by theme (particles, verb forms, adjectives, connecting sentences, and so on), searchable by pattern or English meaning. Points not yet reached are readable but marked "not yet learned". A "practice this" button starts a 10-exercise drill on any point (word, kanji and kana pages have one too). A point not yet reached is not locked: the drill says where the path teaches it and starts with its teaching card.

**Counter practice**

Japanese counts things with counters chosen by the kind of object: 本 for long, thin things, 枚 for flat ones, 匹 for small animals, 人 for people, 冊 for books, 杯 for cups and glasses, 台 for machines, 個 for small objects, 回 for times, and the native つ series. The reading of a number with its counter changes in ways learners have to memorize: いっぽん, さんぼん, ろっぽん; ひとり, ふたり; いっぴき, さんびき. Under the Library areas, a "Practice" heading lists the practice modes of the active course's language; for Japanese that is "Counters" (FR-246). A course whose language has no practice modes shows neither the heading nor any entry.

A counters session has 10 exercises drawn at random from a counter table (each counter, what it counts with example nouns, and its readings for 1 to 10, 100, 1000 and 何 "how many", sound changes and irregulars included):

- choose the counter for a number of things ("Which counter for 3 pencils?" → 本);
- type the reading of a number with its counter ("Read 3本" → さんぼん);
- type a count from English ("six cups" → ろっぱい or 6杯);
- ask "how many?" with a counter (何本 → なんぼん; for つ, いくつ).

Nouns are given in English, so a learner can practise counters before meeting the words. Nothing is locked: counters are recommended from a unit of the N5 path, and a learner who has not reached it sees a short, friendly note they can dismiss ("This is beyond where you are on your path (recommended from N5, ...). Go ahead if you're curious!"). The session earns drill XP. It is not tied to path items, so it never adds review entries, moves review stages or completes path lessons.

**Numbers, prices, times and dates practice**

Japanese numbers group by 万 (ten thousand), not by thousands, and many readings change: さんびゃく, ろっぴゃく, はっぴゃく, さんぜん, はっせん; 4円 is よえん. Clock times read 4時 よじ, 7時 しちじ, 9時 くじ, and 分 is ふん or ぷん by the number (いっぷん, にふん, さんぷん, ろっぷん, じゅっぷん). Months read 4月 しがつ, 7月 しちがつ, 9月 くがつ, and the days of the month 1 to 10, 14, 20 and 24 are irregular (ついたち, ふつか, よっか, ようか, はつか). The Library's "Practice" list offers "Numbers, prices, times and dates" for Japanese (FR-247).

A session has 10 exercises from three sub-skills drawn at random (numbers, prices, clock times, dates, days of the week), each with a short teaching card of its rules, shown when the learner has not yet reached the recommended point (a learner beyond it gets the exercises without cards):

- read a number, price, time, date or weekday in kana ("Read ¥1,280" → せんにひゃくはちじゅうえん; "Read 午後3時半" → ごごさんじはん);
- say an English time, date or weekday in Japanese ("3:30 pm" → 午後3時半, 午後3時30分 or the kana; "April 8" → 4月8日 or しがつようか);
- hear a number, price, time, date or weekday and type it, in kana or as written (せんにひゃくはちじゅうえん → ¥1,280, 1280円 or the kana); it can be skipped like any listening exercise;
- choose a reading against near-misses ("How do you read 8日?" ようか, not よっか or はちにち; "6分" ろっぷん, not ろくふん).

Like counters, nothing is locked: the mode is recommended from an early unit of the N5 path, a learner who has not reached it sees the dismissible note, and the session earns drill XP without review entries or path progress.

**Conjugation practice**

"Conjugation" is the third Japanese entry under "Practice" (FR-249). Its entry lists the conjugation forms as checkboxes (polite ます, ません and ました; te-form; plain past た; plain negative ない and なかった) with a Start button. Forms whose grammar point the learner has learned are ticked by default; any other form can be ticked too and is marked "not yet learned". Nothing is locked. A session has 10 exercises, each an EX-10 conjugate exercise in the forward direction only: a verb or adjective and a form, and the learner types the conjugation (食べる, te-form → 食べて). The picked forms take turns. Words come from the learner's learned verbs and adjectives; when there are too few, words not learned yet (path order) and then a built-in set (one per verb class, with する, 来る and 行く) fill in, shown with their meaning. A wrong answer shows the correct form and its rule ("う-verb: む → んで").

Each picked form not learned yet starts the session with its formation table as a teaching card (one row per verb and adjective class, with an example), and the intro shows the dismissible "beyond where you are on your path" note when the path teaches the form further on. The session earns drill XP and, like counters, never adds review entries, moves review stages or completes path lessons. Starting again within 24 hours with the same forms resumes the session; a different pick starts a new one.

**Loanwords from English practice**

Japanese has thousands of words borrowed from English (外来語, gairaigo), written in katakana and reshaped to Japanese sounds: コーヒー coffee, パソコン personal computer, エレベーター elevator. Many are easy wins for an English speaker once the sound changes are familiar; some are false friends whose meaning moved away from the English (マンション is a condominium, not a mansion; クレーム is a complaint, not a claim; コンセント is a power outlet). The Library's "Practice" list offers "Loanwords from English (外来語)" for Japanese (FR-255).

The plugin carries a curated list of over 500 loanwords in categories (food and drink, home, clothing, technology, sports and leisure, transport and places, work and school, everyday words, and made-in-Japan English and false friends), each with its accepted English meanings, accepted katakana spellings (コンピューター or コンピュータ) and, for a false friend, the English it was made from. A session practises 5 words at random, each in 2 of these exercises:

- type the meaning of a katakana word in English ("What does コーヒー mean?" → coffee);
- write an English word in katakana, typed in romaji or kana ("Write "coffee" in katakana" → コーヒー; any word with that meaning is right, so パソコン answers "computer"); a false friend is asked by its English source and meaning;
- choose the meaning of a katakana word from 4, the distractors from the same category; a false friend's English source is one of them, so the trap is taught (マンション: "mansion" is wrong);
- choose the katakana word for an English meaning from 4.

A learner who has not reached the last katakana unit sees a teaching card for each of the session's words first (the katakana, its hiragana reading, the meaning and, for a false friend, its English source) and the dismissible beyond-your-path note. Nothing is locked. Like the other practice modes, each completed session earns drill XP (5 XP) and adds no review entries, review answers or path progress.

**Word emphasis practice**

Russian spelling does not show which vowel of a word is stressed (ударение), and the stress can tell two words apart: за́мок is a castle, замо́к a lock. The Library's "Practice" list offers "Word emphasis" for Russian, and for no other language (FR-266). The name is plain English so that a learner at any level understands it.

A session has 15 different words at random from the ones the learner has learned, or fewer when they have learned fewer; when none suits, the page says to do a lesson first. Each is an EX-13 exercise: the word large and without its stress mark, its meaning under it, and every vowel a button. The learner picks a vowel and checks it, with a second try like every exercise; then the word shows with its stress mark and can be heard. A word with two accepted stresses (творо́г, тво́рог) takes either. Words with one vowel, words with ё (always stressed), phrases, and compounds with two stresses are left out. Like the other practice modes, a completed session earns drill XP and adds no review entries, review answers or path progress.

**Common sayings practice**

Every language has sayings that can't be understood word by word: 猿も木から落ちる is "even monkeys fall from trees" and means that experts make mistakes too. The Library's "Practice" list offers "Common sayings" for each language that has a list (FR-267). Japanese, Russian and Spanish have over 100 each: Japanese proverbs (ことわざ), idioms (猫の手も借りたい) and four-character idioms (一石二鳥); Russian proverbs (Без труда не вытащишь и рыбку из пруда) and set phrases (вешать лапшу на уши); Spanish proverbs (En boca cerrada no entran moscas) and idioms (tomar el pelo).

A session takes 5 sayings, first from the levels the learner has reached. Each is taught on a card, as the path never teaches them: the saying with its furigana or stress marks and its sound, what it means, what it says word for word, a matching English saying if there is one, how it is used (a rude or old-fashioned saying says so), and an example. Then each is asked in 2 of these ways:

- choose what the saying means, or choose the saying for a meaning;
- finish the saying, with its meaning given (猿も木から …);
- put its words in order;
- choose the saying that fits a situation ("The math teacher adds two numbers wrong.").

Many Spanish sayings belong to one country or a few, so this list has a picker (FR-268): "Used widely", which is ticked at the start, each country that has sayings of its own, and "Not sure where". A session teaches and asks only sayings of what is ticked. The card says where a saying is used, what others say for the same idea ("Others say: estirar la pata (used widely)"), and warns where a word is rude in another country (coger, pedo).

Sayings with a similar idea are never wrong options for each other, so exactly one answer is right. Like the other practice modes, a completed session earns drill XP and adds no review entries, review answers or path progress. Sayings can't be added to reviews or study lists.

## 7. Reviews

Every item taught in a lesson enters a fixed-interval spaced-repetition ladder; answering correctly moves it up a stage, answering wrongly moves it down (PR-40 to PR-43).

| Stage | Name shown | Next review after a correct answer |
| --- | --- | --- |
| 1 | Learning | 4 hours |
| 2 | Learning | 1 day |
| 3 | Learning | 3 days |
| 4 | Familiar | 1 week |
| 5 | Familiar | 2 weeks |
| 6 | Strong | 1 month |
| 7 | Mastered | 4 months |
| 8 | Retired | Never; no longer reviewed |

**Rules**

- A wrong answer drops the item 1 stage from stages 1 to 4, and 2 stages from stage 5 and above; it is then due again after that stage's interval.
- Review facets: a kanji is reviewed on meaning and on reading; a word on meaning, reading (only when it is written with kanji: a word written only in kana shows its reading) and (if it has audio) listening; a grammar point through a fill-the-blank or reorder exercise drawn from its pool. An item moves up only when all its facets are answered correctly in the session.
- Kana enter the ladder too, but skip straight to stage 4 after the kana lesson's own drills.
- The Review tab shows the number due now, a start button, and a 7-day forecast of items coming due per day.
- A review session serves up to 20 items at a time, oldest due first, mixing item types; the learner can stop at any point and keep credit for what was answered. Reviews give the same one immediate second try as lessons, to forgive slips and mis-taps; an item drops a stage only if the second try is also wrong.
- Settings: daily cap on new lesson items (default 20) and on reviews (default 100). When reviews due exceed 150, the path suggests reviewing before starting new lessons, but does not block.
- A learner can manually send any item back to stage 1 or retire it from its detail page.
- The item's stage appears as a colored ring on its tile everywhere in the app.

The intervals are a starting point and are stored as configuration, so they can be tuned without changing the experience described here.

## 8. Audio and text display

Every word and sentence has a speaker button, tapping a word in a match pairs exercise speaks it (the meanings stay silent), and Japanese text follows the learner's furigana setting everywhere (PR-6, PR-7, PR-50 to PR-53).

**Audio**

- Speaker button on teaching cards, feedback bars, detail pages and example sentences; a second button plays at half speed.
- Audio auto-plays when a new item is shown and when an answer is revealed; auto-play can be turned off.
- Listening exercises hide the text until the answer is checked. A "can't listen now" button skips listening exercises for 15 minutes with no penalty.
- Clips are generated on the server by a free text-to-speech voice the first time they are played (a wait of under a second) and kept for every later play, so nobody records anything. If the server cannot produce a clip, the app speaks with the Japanese voice built into the learner's device; if the device has none, speaker buttons are hidden and listening exercises are skipped. An author can still replace any clip with an uploaded recording.

**Japanese text display** (*language-specific*)

| Setting | Behavior |
| --- | --- |
| Furigana: always | Readings shown above every kanji |
| Furigana: unlearned only (default) | Readings shown only above kanji the learner has not yet reached stage 4 |
| Furigana: never | No readings; tap a word to reveal |
| Romaji | Shown only inside the Kana section; off everywhere after it |
| Text size | Normal or large Japanese text |

**Typing Japanese** (*language-specific*)

- Kana answer fields convert romaji to hiragana as the learner types ("ka" becomes か); holding shift or typing in capitals gives katakana.
- A device IME works too; the field accepts kana directly.
- Typed sentence exercises open as a word bank at every width, with 2 to 4 wrong words from the lesson; a "type instead" toggle switches to typing and back, and the Profile setting picks which form starts.

## 9. Gamification and social

XP is the single currency: it feeds the daily goal, the level, the weekly leaderboard and friend comparisons (PR-60 to PR-66). There are no hearts, lives or purchases.

**XP**

| Action | XP |
| --- | --- |
| Complete a new lesson | 10 |
| Complete a round of a new lesson before its last (the last earns the new lesson's XP) | 10 |
| Accuracy bonus (90% or better before the retry round) | +5 |
| Replay a completed lesson | 5 |
| Each review item answered correctly | 1 |
| Complete a unit review | 20 |
| Pass a unit test-out | 30 |
| Pass a section test-out | 60 |
| Complete a unit challenge (first time / replay) | 15 (+8 accuracy bonus) / 8 |
| Reference-page practice drill, a topic, component or practice mode session, or a study list session | 5 |

**XP boosters** (PR-67)

A booster multiplies every XP award for a short time and starts the moment it is earned, with a countdown shown on the Learn tab and in the lesson player.

| Booster | Lasts | Earned by |
| --- | --- | --- |
| 1.5x | 10 minutes | Finishing a lesson with no exercise marked incorrect |
| 2x | 15 minutes | Reaching the daily goal; clearing every review due that day |
| 3x | 15 minutes | Completing a unit; each 7th day of a streak |

- Only one booster is active at a time. A higher multiplier earned while one is running replaces it; an equal or lower one adds 5 minutes to the running booster.
- Boosted XP counts everywhere: daily goal, level, leaderboard and achievements.
- The timer runs in real time and does not pause when the app is closed.
- These triggers and durations are starting values, stored as configuration.

**Daily goal, levels and streaks**

- Daily goal: the learner picks 10, 20, 30 or 50 XP (20 until the learner picks one); a ring on the Learn tab fills as XP is earned.
- Level: kept separately for each course and rises with the XP earned in that course; each level needs 100 XP more than the last (level 2 at 100, level 3 at 300, level 4 at 600).
- Streak: counts consecutive days on which the learner earned at least 10 XP, using the learner's own time zone. The time zone is not a setting: it follows the device the learner last used.
- Streak freeze: covers one missed day, but only if the learner chooses to. A learner holds at most 2 and earns one for every 7-day run. On returning after missing as many days as freezes held or fewer, the Learn tab asks whether to spend that many freezes to keep the streak; saying no, or earning XP before answering, resets the streak (freezes are kept). Missing more days than freezes held resets the streak without asking.
- Milestone streaks (7, 30, 100, 365 days) get a full-screen celebration.

**Leaderboard**

- One board for everyone on the server, ranked by XP earned this week.
- The week runs Monday 00:00 to Sunday 23:59 in the server's time zone; the top three of the finished week get a badge on their profile.
- Learners can opt out; they then see the board but do not appear on it.

**Friends**

- A learner can follow anyone on the server; following is one-way and needs no approval, since everyone is invited.
- The Friends list shows each person's streak, level, weekly XP and course section.
- A learner can send a one-tap "nice work" or "keep going" nudge, shown as an in-app notification, at most once per friend per day.
- Any learner can turn off nudges and leaderboard visibility in settings.

**Achievements**

One language-neutral set for every language. Characters, words, grammar, course and drawing achievements are earned once per language, so each new language offers them again; streak and effort achievements are earned once per account.

| Group | Examples |
| --- | --- |
| Streak | 7, 30, 100, 365 days |
| Characters | 10, 50, 100, 300, 650 characters at Familiar or above (languages with character study; Japanese counts kanji) |
| Words | 100, 500, 1,000, 3,000 words at Familiar or above |
| Grammar | 10, 50, 100 grammar points learned |
| Course | 1, 2, 3, 4, 6, 8, 10, 12, 17, 23 sections complete; 1, 2, 3, 4, 5, 6 levels complete (Kana, N5, N4, N3, N2, N1) |
| Effort | First perfect lesson; 100 reviews in a day; 1,000 XP in a week |
| Drawing | 100 characters drawn from memory (languages with stroke drawing) |

## 10. Themes and visual direction

The app is bright, rounded and playful, and gets its personality from color, shape and motion instead of mascot characters (PR-65).

- **Shape language.** Chunky rounded buttons with a pressed-down state, pill-shaped progress bars, circular lesson nodes on a winding path, large friendly type.
- **Color as meaning.** Each lesson type keeps its color in every theme (vocabulary blue, kanji purple, grammar green, listening orange, review gold). Correct is green, wrong is red, and both always carry an icon as well.
- **Celebration without characters.** Confetti, a growing streak flame icon, XP counters that tick up, progress rings that close, and short sound effects. All motion and sound can be reduced or turned off.
- **Neutral ground.** Backgrounds and cards are neutral in every theme; the theme's accent marks what can be acted on and where the learner is, so color keeps its meaning.
- **Type and icons.** Interface text is set in Rubik and the interface's own icons are drawn line icons (Lucide), both served by the app. Emoji appear only where content supplies them (topics, stories).
- **Themes.** The learner picks one in settings; each has a light and a dark variant.

| Theme | Feel | Accent |
| --- | --- | --- |
| Sakura (default) | Soft and warm | Pink |
| Matcha | Calm | Green |
| Umi | Cool and clear | Ocean blue |
| Yuyake | Energetic | Sunset orange |
| Sumi | High contrast, minimal | Ink black and white |

- **Accessibility.** Every screen meets WCAG 2.2 AA in every theme; nothing depends on color alone; every action is reachable by keyboard and never needs a drag; tap targets are at least 44 px; each screen names itself in the tab and to screen readers; words in the course language are marked with it, so they are read in it; the number keys that pick an answer can be turned off.

## 11. Accounts, settings and administration

People join only through an invite, and everything an admin needs, including content authoring, is inside the app (PR-70 to PR-76).

**Joining and signing in**

1. An admin creates an invite: email address, account type (learner or admin), expiry (default 7 days), single use. The app emails the link and also shows it to copy.
2. The invitee opens the link, chooses a username, display name and password, and picks a daily goal.
3. The Learn tab opens on the first lesson.

Sign-in is by username or email and password, and a device stays signed in for 30 days. Password reset is by emailed link; in case email is unavailable, an admin can set a temporary password, and the learner must choose a new password when they sign in with it.

**Learner settings**

| Group | Settings |
| --- | --- |
| Profile | Display name, avatar color and initial, password |
| Study | Daily goal, new-item cap, review cap, drawing exercises on or off, start typed answers as a word bank, number keys pick an answer on or off |
| Display | Theme, light, dark or follow the device (default), furigana mode, Japanese text size |
| Sound and motion | Sound effects, audio auto-play, reduced motion |
| Social | Appear on leaderboard, allow nudges |
| Data | Export my progress, delete my account |

**Roles**

| Account type | Can |
| --- | --- |
| Learner | Study, manage own settings and data |
| Admin | Everything a learner can, plus create and edit course content, resolve answer reports, and manage users, invites, imports, backups and server settings |

There is no separate author role. Where this spec says "author", it means an admin doing content work.

**Admin console**

- Users: list with role, last active, streak; change role, disable, reset password.
- Invites: create, list, revoke.
- Activity: active learners per day, lessons and reviews completed, open answer reports.
- Imports: run or re-run a dataset import and see its result.
- System: app version, storage used, last backup time, "back up now".

**Content editor**

- One page per level of a course: a home with the courses, a course's sections, a section's units, a unit's lessons, and the lesson editor. Each page shows only its own level, with breadcrumbs back up. Rows can be added, renamed, deleted, published and reordered, by drag or with buttons.
- The tools that belong to no level (items, sentences, answer reports, pins to review) each have a page of their own, linked from the home.
- Item editors for words, kanji and grammar points; imported fields are pre-filled and can be overridden without being lost on re-import.
- Grammar point editor with the blocks from section 6 and a sentence editor that splits and joins tiles, marks furigana and highlights the pattern. Imported sentences arrive with tiles already filled in and marked unreviewed; an author's tiles are never overwritten. Each sentence shows its grammar level and whether it is a challenge sentence, and the author can override that.
- Word lists: a supplementary list of common words per level that the level lists lack, and a word blocklist per language (empty at start) that keeps imported sentences containing those words out and flags them in authored content.
- Lesson editor: choose the lesson's new items, then either let the app generate exercises from item data (vocabulary, kanji, kana, listening) or hand-write exercises (grammar). Generated exercises can be pinned, edited or removed.
- Preview plays the lesson exactly as a learner would see it.
- Draft and published states at lesson and unit level; publishing a change never resets learner progress.
- Answer reports inbox: accept (adds to the accept list) or dismiss.

## 12. Adding a language

A new language is a content pack plus a small language plugin; the learner experience above stays the same apart from the parts marked language-specific (PR-80 to PR-82).

| Part | What it provides | Japanese | A language like Spanish |
| --- | --- | --- | --- |
| Content pack | Course structure, items, sentences, grammar points | Kana, N5 to N1 | A1 to C2 |
| Scripts | Which writing systems exist and how to show readings | Hiragana, katakana, kanji, furigana | Latin only, no readings |
| Character study | Whether character pages, stroke animation and drawing are on | On | Off |
| Input help | How typed answers are assisted | Romaji-to-kana | Accent-key helper |
| Answer checking | How answers are normalized and compared | Kana and kanji equivalence | Accent and case tolerance |
| Word breaking | How a sentence splits into tappable words and tiles | Tiles stored with each sentence and authored exercise answer: seeded at import or on save by a morphological analyzer, corrected by authors | Spaces |
| Item fields | Extra facts an item carries | On and kun readings, pitch (later) | Gender, plural |
| Voice | Which text-to-speech voice to use | Japanese voice | Spanish voice |
| Levels | The level framework for sections | JLPT N5 to N1 | CEFR A1 to C2 |

A learner can enroll in more than one course and switches between them from the Learn tab. The streak and daily goal are shared across courses. XP totals, level, reviews and progress are per course, so a learner can be level 40 in Japanese and level 75 in Spanish. The weekly leaderboard counts XP from all courses.
