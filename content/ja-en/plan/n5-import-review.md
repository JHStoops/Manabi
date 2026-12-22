# N5 import review (draft for owner review)

Issue #89. The datasets were imported into a throwaway database to produce the numbers below. Nothing here is committed to the course; it is for the owner to read.

## How the imports were run

Fresh PostgreSQL database, `LEVEL_CEILING` at its default (N3), code at `origin/main` a68bd05. Datasets downloaded on 2026-12-12 into a folder outside the repository.

| Step | Command                                      | Result                                                                                         |
| ---- | -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1    | `pack import content/ja-en --structure-only` | course, sections, topics, supplementary and blocked words                                      |
| 2    | `import kanjidic2` (2026-12-12 download)     | 10,384 kanji added                                                                             |
| 3    | `import level-lists` (tanos, 2010-11-21)     | levels N5, N4: 1,272 added, 245 updated                                                        |
| 4    | `import jmdict` (2026-12-12 download)        | 1,398 words added, 1,547 kanji links, 3 unmatched                                              |
| 5    | `import kanjivg` (r20260714)                 | 142 kana items, 6,556 stroke sets; 3,980 kanji have no KanjiVG strokes (none of them N5 or N4) |
| 6    | `pack import content/ja-en`                  | units, lessons, grammar points, authored sentences                                             |
| 7    | `import tatoeba` (2026-12-12 download)       | 22,974 sentences kept; run twice, the second run set the grammar levels of 228                 |

Order note: the README order puts KanjiVG before the full pack import because the pack's kana lessons need the kana items it creates. GitHub is not reachable from the sandbox, so KanjiVG r20260714 came from the existing local copy of the same pinned release instead of the download script.

## Level lists and JMdict

- Not found in JMdict (unmatched, so no item and not in the plan): N5 `ゆっくりと` (JMdict has `ゆっくり`), N5 `誰` read `だれか` (the item `誰` exists with reading だれ), N4 `真中`. Suggested fix: add `ゆっくり` to `lists/supplementary-words.yaml` (it is not a plan blocker).
- Wrong sense picked for a kana-only list entry (JMdict has several homophones; the importer keeps the best-scored one). These need a `senses` override before their lessons ship:

| Item                        | Imported meaning                 | Should be                                                      |
| --------------------------- | -------------------------------- | -------------------------------------------------------------- |
| `ja:word:たて:たて`         | sword fight                      | vertical (縦)                                                  |
| `ja:word:ほんとう:ほんとう` | main island                      | truth, really (本当)                                           |
| `ja:word:よい:よい`         | evening; early night hours       | good                                                           |
| `ja:word:ほう:ほう`         | oh; ho                           | direction, side (方)                                           |
| `ja:word:はく:はく`         | to sweep                         | to put on (shoes, trousers; 履く)                              |
| `ja:word:はし:はし`         | beak; bill                       | chopsticks (箸) or bridge (橋)                                 |
| `ja:word:あまり:あまり`     | remainder; remnant (first sense) | not very (with a negative); the first sense should be that one |

## Sentences dropped by the filters (Tatoeba, all levels up to the ceiling)

Counts from the import run. A sentence counts once for each filter it fails, so the numbers are not additive. Per-sentence lists are not stored by the importer.

| Filter                                               | Dropped |
| ---------------------------------------------------- | ------- |
| No direct English translation                        | 16,174  |
| Contains Latin letters                               | 1,081   |
| Longer than 15 characters                            | 109,470 |
| Owner is not a native Japanese speaker (or has none) | 54,035  |
| Contains a blocked word                              | 0       |
| Uses a word above its level that is not on the lists | 45,289  |

- Blocklist: `lists/blocked-words.yaml` is empty (`[]`), so the blocklist dropped nothing and archived nothing. Before the N5 course is published the owner should decide which words belong on it; Tatoeba contains vulgar and violent sentences that pass the other filters. I spot-read 45 random N5 sentences and found none, but a sample of 45 in 11,937 does not tell much.
- Kept: 11,937 sentences at vocabulary level N5 and 10,940 at N4 (all unreviewed); the pack also has 83 authored sentences.
- The unknown-words filter is the largest effect in the N5 range: FR-234 expects the supplementary list to be seeded with the missing words that block the most sentences. The run summary does not rank them, so that check is still open for the owner (the importer would need to report the top words). Update 2026-12-22: it does now; the result is in `sentence-drops.md` (#446).

## Sentences marked challenging by the grammar-level check (FR-236)

Only points present in the course are detected (15 today), so most sentences have no grammar level. After the 69 new points are authored, run the Tatoeba import again: the number of challenging sentences will change a lot.

| Vocabulary level | Grammar level | Point                                          | Sentences |
| ---------------- | ------------- | ---------------------------------------------- | --------- |
| N4               | N3            | んじゃない (`ja:grammar:n-ja-nai-prohibitive`) | 6         |
| N4               | N3            | とする (`ja:grammar:to-suru`)                  | 2         |
| N5               | N3            | んじゃない (`ja:grammar:n-ja-nai-prohibitive`) | 8         |
| N5               | N4            | させてもらう (`ja:grammar:sasete-morau`)       | 2         |
| N5               | N4            | てほしい (`ja:grammar:te-hoshii`)              | 33        |
| N5               | N4            | ておく (`ja:grammar:te-oku`)                   | 62        |

Total: 113 sentences (105 with N5 vocabulary).

Findings from reading all of them:

- Detection looks right: every N5/N4 case is a real ておく, てほしい, させてもらう or んじゃない sentence, including the contracted とく/とけ forms.
- Many ておく sentences are everyday phrases (`取っておいて`, `置いといて`, `待っとくよ`). ておく is level N4 in the pack, so they stay challenging until the owner decides whether it belongs at N5; the plan does not list it as an N5 point.
- Translation problems found: `家に帰るんじゃないよ。` is translated "I'm not going home." (it means "Don't go home."); `先生、こちらが私の母です。` has "Sir" for 先生 (in the N5 sample). Authors should fix these two before they ship.

Full list of the 113 challenging sentences (Tatoeba id, text, translation, levels, point):

| Tatoeba id | Text                               | Translation                                    | Vocab | Grammar | Point        |
| ---------- | ---------------------------------- | ---------------------------------------------- | ----- | ------- | ------------ |
| 9036013    | 今夜はお風呂に入るとするか。       | I think I'll take a bath tonight.              | N4    | N3      | とする       |
| 9088963    | そのボタンに触るんじゃない！       | Don't touch that button!                       | N4    | N3      | んじゃない   |
| 9969949    | そう書くんじゃない。こう書け。     | Don't write like that. Write like this.        | N4    | N3      | んじゃない   |
| 10089688   | ここで騒ぐんじゃない。             | Don't be noisy here.                           | N4    | N3      | んじゃない   |
| 10540104   | 学校に遅れるんじゃない。           | Don't be late to school.                       | N4    | N3      | んじゃない   |
| 11733143   | もしできるとしたら、どうする？     | If you could do that, would you?               | N4    | N3      | とする       |
| 12432432   | 寝た子を起こすんじゃない。         | Let sleeping dogs lie.                         | N4    | N3      | んじゃない   |
| 12928148   | 汚い手で触るんじゃない。           | Don't touch this with your dirty hands.        | N4    | N3      | んじゃない   |
| 143707     | 水を出しっぱなしにしておくな。     | Don't leave the water running.                 | N5    | N4      | ておく       |
| 164453     | 私に何をしてほしいって言うの？     | What do you want me to do?                     | N5    | N4      | てほしい     |
| 171792     | 今日はこのくらいにしておこう。     | That's enough for today.                       | N5    | N4      | ておく       |
| 171833     | 今日はここまでにしておこう。       | Let's call it a day today.                     | N5    | N4      | ておく       |
| 175176     | 見ておくべきだ。                   | You should try to see it.                      | N5    | N4      | ておく       |
| 188615     | 鉛筆を買っておけばよかった。       | He should have bought some pencils.            | N5    | N4      | ておく       |
| 201779     | ドアを閉めておきなさいよ。         | Keep the door closed.                          | N5    | N4      | ておく       |
| 201798     | ドアを開けておきなさい。           | Keep the door open.                            | N5    | N4      | ておく       |
| 201831     | ドアは閉めておきなさい。           | Keep the door closed.                          | N5    | N4      | ておく       |
| 205368     | それはもう明日にしておけよ。       | You should leave it for tomorrow.              | N5    | N4      | ておく       |
| 213562     | そこ閉めておいて。                 | Leave it closed.                               | N5    | N4      | ておく       |
| 215911     | じゃあ、言わせてもらうけど。       | Let me tell you something.                     | N5    | N4      | させてもらう |
| 235180     | ５０ドル貸して欲しいんですけど。   | I would like to borrow fifty dollars from you. | N5    | N4      | てほしい     |
| 235206     | ４時に帰らせてもらいます。         | I am leaving at four.                          | N5    | N4      | させてもらう |
| 780927     | 行くんじゃない。                   | Don't go.                                      | N5    | N3      | んじゃない   |
| 1152237    | あなたに歌ってほしい。             | I want you to sing.                            | N5    | N4      | てほしい     |
| 1452344    | 知っておくべきだよ。               | You should know it.                            | N5    | N4      | ておく       |
| 2043900    | 私に何を言ってほしいのですか。     | What do you want me to say?                    | N5    | N4      | てほしい     |
| 2141975    | あなたにそれをして欲しくない。     | I don't want you to do that.                   | N5    | N4      | てほしい     |
| 2409468    | トムに話しておくべきだった。       | I should've told Tom.                          | N5    | N4      | ておく       |
| 3138553    | 飲みすぎるんじゃないよ。           | Don't drink too much, okay?                    | N5    | N3      | んじゃない   |
| 3366930    | トム、ここに入っておいで。         | Get in here, Tom.                              | N5    | N4      | ておく       |
| 3480304    | さあ、行っといで。                 | Go now.                                        | N5    | N4      | ておく       |
| 3480393    | これ取っておいて。                 | Take it.                                       | N5    | N4      | ておく       |
| 3488724    | やって欲しいなら、頼めよ。         | Say please.                                    | N5    | N4      | てほしい     |
| 3496814    | ここだけの話にしておいて。         | Keep it quiet.                                 | N5    | N4      | ておく       |
| 3496819    | ここに置いておいて。               | Leave it here.                                 | N5    | N4      | ておく       |
| 3565366    | さあ、ついておいで。               | Come on, follow me.                            | N5    | N4      | ておく       |
| 3565373    | 家に帰るんじゃないよ。             | I'm not going home.                            | N5    | N3      | んじゃない   |
| 3573583    | 取っておいて。                     | Keep it.                                       | N5    | N4      | ておく       |
| 5348306    | 私はそれを取っておきたいです。     | I want to keep that.                           | N5    | N4      | ておく       |
| 5961310    | トムに一緒に歌って欲しいです。     | We want Tom to sing with us.                   | N5    | N4      | てほしい     |
| 7422876    | トムに行って欲しくなかった。       | I didn't want Tom to go.                       | N5    | N4      | てほしい     |
| 8016876    | メアリーに帰ってきてほしい。       | I want Mary back.                              | N5    | N4      | てほしい     |
| 8071594    | お金を返してほしかった。           | I wanted my money back.                        | N5    | N4      | てほしい     |
| 8075111    | トムに来てほしかった。             | I wanted Tom to visit me.                      | N5    | N4      | てほしい     |
| 8075130    | トムに静かにしてほしかった。       | I wanted Tom to be quiet.                      | N5    | N4      | てほしい     |
| 8579886    | トムは知っておくべきだ。           | Tom ought to know.                             | N5    | N4      | ておく       |
| 8580341    | 少し寝ておかないといけないな。     | I need to get some shut-eye.                   | N5    | N4      | ておく       |
| 8609914    | 何を買ってきてほしいの？           | What do you want me to buy for you?            | N5    | N4      | てほしい     |
| 8618076    | 会ってほしい人がいるんだ。         | I have someone I want you to meet.             | N5    | N4      | てほしい     |
| 8639649    | トム、私の話を聞いてほしいの。     | Tom, I want you to listen to me.               | N5    | N4      | てほしい     |
| 8649356    | 冷蔵庫を閉めといてよ。             | Close the refrigerator.                        | N5    | N4      | ておく       |
| 8779295    | これ、冷蔵庫に入れておくよ。       | I'll put this in the fridge.                   | N5    | N4      | ておく       |
| 9023443    | ここに置いといて。                 | Leave it here.                                 | N5    | N4      | ておく       |
| 9124385    | 晩ご飯、取っといてね。             | Save dinner for me.                            | N5    | N4      | ておく       |
| 9176367    | この手紙、出しといてくれる？       | Will you mail this letter for me?              | N5    | N4      | ておく       |
| 9203131    | 終わったら、窓を開けときなさい。   | When you're done, open the window.             | N5    | N4      | ておく       |
| 9434925    | 部屋はきれいにしときなさいよ。     | Keep your room clean.                          | N5    | N4      | ておく       |
| 9458068    | ついておいで。行き方知ってるよ。   | Follow me. I know the way.                     | N5    | N4      | ておく       |
| 9700634    | 窓を開けて欲しいの？               | Do you want me to open a window?               | N5    | N4      | てほしい     |
| 9814128    | あの絵は見とくべきだったね。       | You should've seen the picture.                | N5    | N4      | ておく       |
| 9831330    | お風呂洗って、入れといてね。       | In preparation, clean the bath and fill it.    | N5    | N4      | ておく       |
| 9831332    | お風呂洗っといてね。               | Go scrub the bathtub.                          | N5    | N4      | ておく       |
| 9838008    | 私と一緒にいてほしいの。           | I want you to stay with me.                    | N5    | N4      | てほしい     |
| 9859328    | そこに置いといて。                 | Leave it there.                                | N5    | N4      | ておく       |
| 9964409    | ちょっとここに置かしといて。       | Just put it down here.                         | N5    | N4      | ておく       |
| 9988873    | トムを困らすんじゃない。           | Don't bother Tom.                              | N5    | N3      | んじゃない   |
| 10049455   | やっといたよ。                     | I did that for you.                            | N5    | N4      | ておく       |
| 10059669   | 待っとくよ。                       | I'll wait for you.                             | N5    | N4      | ておく       |
| 10087697   | トムを一人にしといてあげたら。     | You should leave Tom alone.                    | N5    | N4      | ておく       |
| 10117904   | 一緒にいて欲しいな。               | I would like you to stay with me.              | N5    | N4      | てほしい     |
| 10153906   | 見て欲しかったんだ。               | I wanted you to see it.                        | N5    | N4      | てほしい     |
| 10154219   | 何かして欲しかった？               | Did you want me to do something for you?       | N5    | N4      | てほしい     |
| 10280525   | あの歌を歌って欲しいな。           | We want you to sing the song.                  | N5    | N4      | てほしい     |
| 10291153   | 一緒に帰って欲しいんです。         | I would like you to go home with me.           | N5    | N4      | てほしい     |
| 10465363   | 覚えときます。                     | I'll remember that.                            | N5    | N4      | ておく       |
| 10465364   | 覚えておきます。                   | I'll remember that.                            | N5    | N4      | ておく       |
| 10543671   | この手紙、出しといてもらえる？     | Could you send this letter for me?             | N5    | N4      | ておく       |
| 10573542   | 二時半まで待っといて。             | Wait until 2:30.                               | N5    | N4      | ておく       |
| 10587985   | 先にトイレ行っといで。             | Please use the bathroom beforehand.            | N5    | N4      | ておく       |
| 10610921   | 耳掃除をして欲しいんです。         | I want the wax cleaned from my ears.           | N5    | N4      | てほしい     |
| 10668529   | もう、静かにしときます。           | I'm going to shut up now.                      | N5    | N4      | ておく       |
| 10668690   | 鉛筆を買っとけばよかったのに。     | He should have bought some pencils.            | N5    | N4      | ておく       |
| 10680233   | もっとペンを買っとかないとな。     | I need to buy more pens.                       | N5    | N4      | ておく       |
| 10687307   | 公園に行っておいで。               | Go to the park.                                | N5    | N4      | ておく       |
| 10820478   | この橋を渡るんじゃない。           | Don't cross this bridge.                       | N5    | N3      | んじゃない   |
| 10880257   | ここに来いって、言っといて。       | Tell him to come here.                         | N5    | N4      | ておく       |
| 10917195   | 私はトムにそれを見てほしい。       | I want Tom to take a look at that.             | N5    | N4      | てほしい     |
| 11013820   | もっと早くやっておけばよかった。   | I should've done that sooner.                  | N5    | N4      | ておく       |
| 11016622   | 台所の電気、消しといて。お願いね。 | Turn off the kitchen light, please.            | N5    | N4      | ておく       |
| 11052190   | そこに椅子を置くんじゃない。       | Don't put the chair there.                     | N5    | N3      | んじゃない   |
| 11052287   | 何があったか、教えて欲しいな。     | I want you to tell me what happened.           | N5    | N4      | てほしい     |
| 11256201   | 難しい言葉を使うんじゃない。       | Don't use hard words.                          | N5    | N3      | んじゃない   |
| 11268219   | 手はきれいにしとかないとね。       | I need to keep my hands clean.                 | N5    | N4      | ておく       |
| 11323889   | 歌を歌って欲しいな。               | I want you to sing me a song.                  | N5    | N4      | てほしい     |
| 11344731   | テレビ見とくよ。                   | I'll watch television.                         | N5    | N4      | ておく       |
| 11455442   | 終わったら、ドア閉めといて。       | When you're done, close the door.              | N5    | N4      | ておく       |
| 11529651   | これは後でよく見ときます。         | I'll take a closer look at this later.         | N5    | N4      | ておく       |
| 11574653   | 知っといた方がいいよ。             | You should know.                               | N5    | N4      | ておく       |
| 11604217   | 日曜日は晴れてほしいですね。       | I hope the weather will clear up on Sunday.    | N5    | N4      | てほしい     |
| 11609777   | これ、冷蔵庫に入れとくね。         | I'll put this in the fridge.                   | N5    | N4      | ておく       |
| 11635750   | ドアには鍵をかけておくね。         | I'm going to lock the door.                    | N5    | N4      | ておく       |
| 11644054   | 私の300ドルを返してほしいの。      | I want my three hundred dollars back.          | N5    | N4      | てほしい     |
| 11741573   | 角に置いといて。                   | Put it in the corner.                          | N5    | N4      | ておく       |
| 11839596   | 一緒にいて欲しい？                 | Do you want me to stay with you?               | N5    | N4      | てほしい     |
| 11924157   | 電話に出るんじゃない。             | Don't answer the phone.                        | N5    | N3      | んじゃない   |
| 11988869   | ありがとう！覚えとく。             | Thanks! I'll remember that.                    | N5    | N4      | ておく       |
| 12459503   | 私をここから出してほしいの。       | I want you to get me out of here.              | N5    | N4      | てほしい     |
| 12561911   | トムとは話してほしくないんだ。     | I don't want you to talk to Tom.               | N5    | N4      | てほしい     |
| 12616963   | 静かにしといてくれる？             | Keep quiet, will you?                          | N5    | N4      | ておく       |
| 12754613   | ありがとう。消しといた。           | Thanks. I've deleted it.                       | N5    | N4      | ておく       |
| 12829691   | ここにいて欲しい。                 | I want you to stay here.                       | N5    | N4      | てほしい     |
| 12925961   | あれ買って欲しい？                 | Do you want me to buy that?                    | N5    | N4      | てほしい     |
| 13019155   | 覚えておけ！                       | Remember!                                      | N5    | N4      | ておく       |

## Spot check of 45 random N5 sentences (unreviewed, no grammar level)

- Translations were natural; only `聞いてよ。` ("You know what?") is loose. No wrong meanings found.
- Segmentation: tiles look right for the particle and verb forms. Long merged tiles show up in casual speech: `持ってくれば`, `忘れてきちゃった`, `40はいってない`. The SDD expects authors to adjust about 1 in 8; this sample had 3 in 45.
- Proper names (トム, メアリー, ボストン) are untiled to items (`itemId` null), as designed.
