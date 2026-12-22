# Dropped sentences: what to recover

Issue #446. Approved by the owner on 2026-12-22. Which Tatoeba sentences the import drops, what now brings them back, and what should stay out. Measured on 2026-12-22 with the course pack, JMdict of 2026-12-22 and Tatoeba of 2026-12-19, each on a fresh, throwaway database.

## Result

| Sentences kept                     | N5     | N4     | Total  |
| ---------------------------------- | ------ | ------ | ------ |
| Before                             | 11,937 | 10,940 | 22,974 |
| After matching more forms of words | 14,227 | 13,270 | 27,595 |
| After 55 more supplementary words  | 14,227 | 17,232 | 31,557 |

The total includes about 98 sentences without a counted word, which have no level. All of them are unreviewed, as before.

## What changed

**Forms of words the course already has.** Many of the top blocking "words" were not missing. The Japanese plugin now matches them (`tileForms` in `packages/lang-ja/src/coverage.ts`):

- a noun with する: 電話する, 結婚する, 勉強する
- 下さい for ください, 本当 for ほんとう, 良い for よい, タバコ for たばこ, すぐ for すぐに
- a group of people: 私たち, 子供たち
- a polite お or ご: お昼, お名前, お会いする
- の and ん in place of a noun (見るのが好き, 行くんだ) are grammar now, not unknown words

I read the links these rules made and listed the wrong ones as exceptions: カエル (frog) is not 帰る, and お前 is not 前.

**Missing words.** 55 words are new in `lists/supplementary-words.yaml`, all at N4, so the N5 course and its plan do not change. They are the words that blocked the most sentences by themselves, for example こと, 時, 絶対, すみません, 頑張る, 日本語 and ない. The N4 plan (#97) must give them lessons. Three got a better meaning than JMdict's first one: ただ, 携帯 and 調子.

**The three words not found in JMdict.** They still show as `unmatched` in the JMdict run, because the level lists still have those rows.

- N5 ゆっくりと: ゆっくり is now on the supplementary list.
- N4 真中: 真ん中 is now on the supplementary list.
- N5 誰 read だれか: nothing to add. A sentence with 誰か already matches 誰 and the particle か.

## What each filter keeps out now

"Alone" counts the sentences that fail only this filter: what relaxing it would add.

| Filter                     | Dropped | Alone  | Recommendation                                                                                  |
| -------------------------- | ------- | ------ | ----------------------------------------------------------------------------------------------- |
| Longer than 15 characters  | 109,470 | 10,514 | Keep                                                                                            |
| Owner not a native speaker | 54,034  | 16,888 | Keep: nobody has checked that these are natural Japanese, and every kept sentence is unreviewed |
| A word not on the lists    | 36,707  | 36,707 | Add words when a level needs them                                                               |
| No direct English          | 16,177  | 647    | Keep: a sentence needs a translation                                                            |
| Latin letters              | 1,081   | 5      | Keep                                                                                            |

A limit of 20 characters would add 7,592 sentences (2,216 at N5 and 5,375 at N4). It would not help much where sentences are missing: N5 words without any would go from 67 to 60, and N4 words from 57 to 46.

Words with no sentence are mostly numbers, dates and second spellings (三日, 九つ, 終る), which other exercises cover, so more sentences would not fix them.

## Words left out on purpose

These block many sentences, but I did not add them. Say so if you want any of them.

- Rough or slang: 俺, お前, あいつ, めっちゃ, マジ, やつ, バカ
- Violent or romantic: 殺す, 彼氏, キスする
- Grammar rather than vocabulary: みたい, ごらん, せい

## See the ranking yourself

`npm run manabi -- import tatoeba ja-en packages/importers/datasets/tatoeba` prints it at the end, and it is stored in the import run's summary: `blockingWords` (the 100 words that keep the most sentences out) and `droppedAlone` (per filter, with examples).
