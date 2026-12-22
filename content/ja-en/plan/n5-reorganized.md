# N5 reorganization plan (draft for owner review)

Issue #449, with #398. Status: **draft, not approved**. No unit file changes until the owner approves it. Once approved it replaces [n5.md](n5.md) as the N5 plan.

## What changes

- The N5 path keeps 42 units, regrouped into three sections of 14, 13 and 15. Section sizes follow the content, not an equal split.
- Every N5 word, kanji and grammar point is introduced as new in one lesson. After that it keeps coming back (see Repetition).
- Themes are staggered. Family, time, food, verbs, adjectives and places each come back in several units instead of filling a block, and all three parts mix nouns, verbs and adjectives.
- Grammar comes when the learner has the words for it and a reason to use it. ます moves from unit 18 to unit 5, い-adjectives from 31 to 13, な-adjectives from 33 to 14. The て-form stays in unit 23.
- Each unit has 1 to 3 grammar points, at most 5 kanji, and word lessons of 4 to 7 words.
- Each unit ends with a listening lesson and a new unit review (10 to 15 exercises). No unit has a review today.
- Two grammar points are added: `wa-desu` (X は Y です), which has a page but is in no lesson today, and `nakatta` (plain past negative), which conjugation practice needs (#398).

| Section                        | Units    | The learner can                                                                                  |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------ |
| N5 Part 1: First conversations | 1 to 14  | introduce people, say what they do and did, tell the time, find things, describe and like things |
| N5 Part 2: Daily life          | 15 to 27 | shop, invite, make plans, talk about dates and weather, ask for help and permission              |
| N5 Part 3: Saying more         | 28 to 42 | give reasons, use plain forms, say what they want and can do, compare, give opinions             |

## Repetition

Today a vocabulary lesson has 5 to 7 new words and usually 10 exercises, so a word gets about two exercises. After that it returns in spaced reviews, on refresher cards while it is still weak, and when a later sentence happens to use it. Lessons do not plan for it.

**In the content (part of this reorganization)**

- Each unit's review mixes that unit's items with items from earlier units.
- Grammar exercises and sentences reuse words from earlier units on purpose. Those words are not the focus of the lesson.
- Target: every word comes back at least once in the next 3 units and at least once more 5 or more units later. Words introduced too late for that come back in the first N4 units. A script reports words that miss the target.

**In the app (proposal, needs an owner decision and its own issue)**

- Each vocabulary, kanji and grammar lesson is played in rounds: 3 by default, and 1 to 6 per lesson as content data. Listening lessons and unit reviews stay at 1.
- Round 1 introduces the items with easy recognition exercises. Round 2 mixes in earlier items. Round 3 asks the learner to produce the answer, with more earlier items.
- The next lesson opens when all rounds are done. Unit test-out still skips everything.
- N5 has 214 vocabulary, kanji and grammar lessons, so 3 rounds make 642 sessions, plus 84 listening and review sessions.
- Grammar lessons need more exercises: most have only 10 authored ones, so rounds 2 and 3 would repeat them.

## Checked by script

- All 663 words, 79 kanji and 79 grammar points are introduced once: none is missing and none is introduced as new twice.
- No kanji comes before a word written with it.
- Grammar points that depend on particular words or on another point come in the same unit as those or later (about 100 such rules, for example て ください after the て-form, いちばん after its word).

Not checked: the words inside existing exercise text. See step 3 below.

## How it will be built

1. Section keys are `ja-en:n5-1`, `ja-en:n5-2` and `ja-en:n5-3`, all with level `N5`. Unit and lesson keys keep the `ja-en:n5:` prefix, so a unit can later move between parts without a new key.
2. Nobody has used the course yet, so units and lessons get new keys that match their new theme. After the first learner starts, keys are fixed again (DR-02).
3. The existing grammar exercises move with their grammar point. Points that now come earlier need their exercises reworded, so they use only words taught by then.
4. The 42 unit reviews are written after the reorder.
5. `masen` and `mashita` in conjugation practice point at the existing `masu` and `masu-past` pages; `nakatta` gets a new page (#398).
6. Practice modes find their recommended unit by level and number, which reads only the first N5 section. They need to name the unit instead. The two stories need new `recommendedFrom` units.
7. Achievements: sections completed stays, with more steps for the longer path, and a new "level completed" group (Kana, N5, N4, N3) is added.

N4 and N3 follow the same pattern: sections sized by their content, staggered themes, 1 to 3 grammar points a unit, planned repetition, and a review in every unit.

## N5 Part 1: First conversations (units 1 to 14)

223 words, 35 kanji, 28 grammar points.

### 1. Hello, you and me

`ja-en:n5:greetings`

- Words 1: はい、いいえ、ええ、ありがとう、どうも、ごめん
- Words 2: 私（わたくし）、私（わたし）、あなた、誰（だれ）、どなた、何（なに）
- Kanji: 何
- Grammar: `wa-desu`: Noun は Noun です (X is Y)
- Grammar: `desu-negative`: Noun じゃありません／ではありません (X is not Y)

### 2. This and that

`ja-en:n5:this-that`

- Words 1: 何（なん）、自分（じぶん）、どれ、この、その、あの、どの
- Words 2: ボールペン、万年筆（まんねんひつ）、本（ほん）、本棚（ほんだな）、机（つくえ）、紙（かみ）
- Kanji: 本
- Grammar: `no`: Noun の Noun (X's Y, the Y of X)
- Grammar: `kore-sore-are`: これ／それ／あれ／どれ (this, that, that over there, which (things))
- Grammar: `kono-sono-ano`: この／その／あの／どの + Noun (this, that, that over there, which + noun)

### 3. Here and there

`ja-en:n5:here-there`

- Words 1: 皆さん（みなさん）、みんな、ここ、そこ、あそこ、どこ
- Words 2: 建物（たてもの）、アパート、家（いえ）、庭（にわ）、玄関（げんかん）、台所（だいどころ）
- Words 3: お願い（おねがい）、どうぞ、ください、さあ、ほう、大丈夫（だいじょうぶ）
- Grammar: `koko-soko-asoko`: ここ／そこ／あそこ／どこ (here, there, over there, where (places))
- Grammar: `to-ya-mo`: Noun と／や Noun, Noun も (と and, with; や and so on; も too, also)

### 4. Family and people

`ja-en:n5:people`

- Words 1: 家族（かぞく）、両親（りょうしん）、お父さん（おとうさん）、お母さん（おかあさん）、父（ちち）、母（はは）、兄（あに）
- Words 2: おまわりさん、警官（けいかん）、医者（いしゃ）、先生（せんせい）、学生（がくせい）、生徒（せいと）
- Kanji: 父 母 先 生 学
- Grammar: `dare-nani`: だれ／なに／どれ (who, what, which)
- Grammar: `yo-ne-ka`: Sentence + よ／ね／か (よ you know; ね isn't it; か a question)

### 5. Eating and drinking

`ja-en:n5:eat-drink`

- Words 1: 食べる（たべる）、飲む（のむ）、読む（よむ）、見る（みる）、行く（いく）、来る（くる）
- Words 2: お茶（おちゃ）、紅茶（こうちゃ）、コーヒー、お酒（おさけ）、ビール、水（みず）
- Words 3: 食べ物（たべもの）、飲み物（のみもの）、お菓子（おかし）、お弁当（おべんとう）、果物（くだもの）、野菜（やさい）、卵（たまご）
- Kanji: 食 水 見
- Grammar: `masu`: Verb-ます／ません (polite present and future)
- Grammar: `wo`: Noun を Verb (the object of the verb)

### 6. Getting around

`ja-en:n5:getting-around`

- Words 1: 帰る（かえる）、歩く（あるく）、ある、居る（いる）、好き（すき）
- Words 2: 駅（えき）、電車（でんしゃ）、地下鉄（ちかてつ）、自動車（じどうしゃ）、車（くるま）、自転車（じてんしゃ）、飛行機（ひこうき）
- Kanji: 行 来 車
- Grammar: `he-vs-ni`: Place へ／に 行きます (へ toward a place; に to a place, or where something is)
- Grammar: `ni-vs-de`: Place に います／あります, Place で Verb (に where something is, で where something happens)

### 7. Numbers

`ja-en:n5:numbers`

- Words 1: 零（れい）、一（いち）、二（に）、三（さん）、四（し）、四（よん）、五（ご）
- Words 2: 六（ろく）、七（しち）、七（なな）、八（はち）、九（きゅう）、九（く）、十（じゅう）
- Words 3: 十（とお）、百（ひゃく）、千（せん）、万（まん）、一つ（ひとつ）、二つ（ふたつ）、三つ（みっつ）
- Kanji: 一 二 三 四 五
- Grammar: `numbers`: 11 から 99、百、千、万 (numbers above ten)
- Grammar: `kudasai`: Noun を ください (please give me)

### 8. Morning to night

`ja-en:n5:clock`

- Words 1: 朝（あさ）、昼（ひる）、晩（ばん）、夜（よる）、夕方（ゆうがた）、今朝（けさ）、今晩（こんばん）
- Words 2: 半（はん）、毎朝（まいあさ）、毎晩（まいばん）、午前（ごぜん）、午後（ごご）、今（いま）、時間（じかん）
- Words 3: 寝る（ねる）、起きる（おきる）、洗う（あらう）、着る（きる）、脱ぐ（ぬぐ）、磨く（みがく）、あびる
- Kanji: 六 七 八 九 十
- Grammar: `clock-time`: ～じ～ふん (telling the time)
- Grammar: `ni-time`: Time に Verb (at/on a time)

### 9. At school

`ja-en:n5:school`

- Words 1: 名前（なまえ）、映画（えいが）、学校（がっこう）、大学（だいがく）、教室（きょうしつ）、授業（じゅぎょう）、宿題（しゅくだい）
- Words 2: 遊ぶ（あそぶ）、する、やる、要る（いる）、できる、なる、昨夜（ゆうべ）
- Kanji: 校
- Grammar: `masu-past`: Verb-ました／ませんでした (polite past)

### 10. Yesterday, today, tomorrow

`ja-en:n5:yesterday`

- Words 1: 今日（きょう）、明日（あした）、昨日（きのう）、一昨日（おととい）、あさって、今週（こんしゅう）、先週（せんしゅう）
- Words 2: 誕生日（たんじょうび）、暇（ひま）、朝御飯（あさごはん）、昼御飯（ひるごはん）、晩御飯（ばんごはん）、夕飯（ゆうはん）、御飯（ごはん）
- Kanji: 今 日
- Grammar: `desu-past`: Noun でした／じゃありませんでした (X was / was not Y)

### 11. My day

`ja-en:n5:my-day`

- Words 1: 休む（やすむ）、住む（すむ）、使う（つかう）、作る（つくる）、掃除（そうじ）、洗濯（せんたく）
- Words 2: あまり、いつも、よく、時々（ときどき）、だんだん、すぐに、いろいろ
- Kanji: 時 午 前 後
- Grammar: `kara-made`: Noun から Noun まで (from X to Y)
- Grammar: `frequency-adverbs`: いつも／よく／ときどき／あまり／ぜんぜん (how often)

### 12. Where is it?

`ja-en:n5:where-is-it`

- Words 1: 前（まえ）、中（なか）、上（うえ）、下（した）、外（そと）、右（みぎ）、左（ひだり）
- Words 2: 横（よこ）、隣（となり）、後ろ（うしろ）、向こう（むこう）、近く（ちかく）、辺（へん）、所（ところ）
- Words 3: 部屋（へや）、廊下（ろうか）、階段（かいだん）、入口（いりぐち）、出口（でぐち）、窓（まど）
- Kanji: 上 下 中
- Grammar: `ga-aru`: Noun が あります／います (there is / I have)
- Grammar: `position-words`: Noun の うえ／した／まえ／うしろ／となり に (above, below, in front of, behind, next to)

### 13. Big and small

`ja-en:n5:big-small`

- Words 1: 大きい（おおきい）、大きな（おおきな）、小さい（ちいさい）、小さな（ちいさな）、高い（たかい）、低い（ひくい）、安い（やすい）
- Words 2: 新しい（あたらしい）、古い（ふるい）、長い（ながい）、短い（みじかい）、多い（おおい）、少ない（すくない）、重い（おもい）
- Words 3: たぶん、ちょうど、とても、たいへん、たくさん、ちょっと、少し（すこし）
- Kanji: 大 小
- Grammar: `i-adjective`: Adj-い です／Adj-くない です (i-adjectives, present)
- Grammar: `degree-adverbs`: とても／すこし／ちょっと／たいへん (very, a little)

### 14. Likes and dislikes

`ja-en:n5:likes`

- Words 1: きれい、りっぱ、上手（じょうず）、下手（へた）、便利（べんり）、大切（たいせつ）
- Words 2: 大好き（だいすき）、嫌い（きらい）、嫌（いや）、有名（ゆうめい）、賑やか（にぎやか）、静か（しずか）
- Grammar: `na-adjective`: Adj-な Noun／Adj です／Adj じゃ ありません (na-adjectives)
- Grammar: `ga-suki`: Noun が すき／きらい です (like and dislike)
- Grammar: `wa-vs-ga`: Topic は ... Noun が ... (は the topic; が the one that is, or that is liked)

## N5 Part 2: Daily life (units 15 to 27)

245 words, 26 kanji, 25 grammar points.

### 15. Shopping

`ja-en:n5:shopping`

- Words 1: 買う（かう）、売る（うる）、貸す（かす）、借りる（かりる）、持つ（もつ）、取る（とる）、置く（おく）
- Words 2: どう、どうして、なぜ、いかが、いくつ、いくら
- Words 3: 四つ（よっつ）、五つ（いつつ）、六つ（むっつ）、七つ（ななつ）、八つ（やっつ）、九つ（ここのつ）、一人（ひとり）
- Kanji: 百 千 万
- Grammar: `ikura-ikutsu`: いくら／いくつ／なんにん (how much, how many)
- Grammar: `native-counters`: ひとつ／ふたつ…とお (counting things one to ten)
- Grammar: `onegai-shimasu`: Noun を おねがいします (polite request, please)

### 16. Invitations

`ja-en:n5:invitations`

- Words 1: 郵便局（ゆうびんきょく）、病院（びょういん）、店（みせ）、八百屋（やおや）、喫茶店（きっさてん）、食堂（しょくどう）、映画館（えいがかん）
- Words 2: 道（みち）、橋（はし）、交差点（こうさてん）、切符（きっぷ）、旅行（りょこう）、散歩（さんぽ）、乗る（のる）
- Words 3: 結構（けっこう）、じゃあ、じゃ、では、それでは、そして
- Kanji: 休
- Grammar: `masen-ka`: Verb-ませんか (would you like to...? (an invitation))
- Grammar: `mashou`: Verb-ましょう (let's...)

### 17. Going to do something

`ja-en:n5:going-to-do`

- Words 1: お金（おかね）、買い物（かいもの）、会社（かいしゃ）、仕事（しごと）、働く（はたらく）、勤める（つとめる）、銀行（ぎんこう）
- Words 2: 知る（しる）、分かる（わかる）、会う（あう）、待つ（まつ）、歌う（うたう）、立つ（たつ）
- Words 3: 全部（ぜんぶ）、いちばん、一緒（いっしょ）、同じ（おなじ）、初めて（はじめて）、初め（はじめ）、始め（はじめ）
- Kanji: 間
- Grammar: `ni-iku`: Verb stem + に いきます／きます (go or come in order to do)
- Grammar: `to-issho`: Noun と いっしょに Verb (together with)

### 18. Friends and other people

`ja-en:n5:friends`

- Words 1: おばあさん、奥さん（おくさん）、子供（こども）、大人（おとな）、男（おとこ）、女（おんな）、二人（ふたり）
- Words 2: 男の子（おとこのこ）、女の子（おんなのこ）、人（ひと）、友達（ともだち）、外国人（がいこくじん）、留学生（りゅうがくせい）
- Words 3: そっち、あっち、どっち、こんな、どんな、いつ
- Kanji: 人 男 女 子 友
- Grammar: `counters-people`: ひとり／ふたり／～にん (counting people)
- Grammar: `donna`: どんな + Noun／こんな + Noun (what kind of, this kind of)

### 19. Dates and the calendar

`ja-en:n5:calendar`

- Words 1: 一日（ついたち）、一日（いちにち）、二日（ふつか）、三日（みっか）、四日（よっか）、五日（いつか）、六日（むいか）
- Words 2: 七日（なのか）、八日（ようか）、九日（ここのか）、十日（とおか）、二十日（はつか）、一月（ひとつき）、日曜日（にちようび）
- Words 3: 月曜日（げつようび）、火曜日（かようび）、水曜日（すいようび）、木曜日（もくようび）、金曜日（きんようび）、土曜日（どようび）、月（つき）
- Kanji: 月 火 木 金 土
- Grammar: `dates`: ～がつ～にち、～ようび (months, days of the month, weekdays)
- Grammar: `itsu-doushite`: いつ／どうして／なぜ／どう (when, why, how)

### 20. Counting things

`ja-en:n5:counting-things`

- Words 1: 言葉（ことば）、意味（いみ）、辞書（じしょ）、字引（じびき）、クラス、鉛筆（えんぴつ）
- Words 2: 半分（はんぶん）、キロ、キログラム、キロメートル、グラム、メートル
- Words 3: ページ、番号（ばんごう）、二十歳（はたち）、年（とし）
- Kanji: 半
- Grammar: `counters-things`: ～まい／～ほん／～こ／～だい／～さつ (counters for flat, long, small, machine, bound things)
- Grammar: `ka-or`: A か B (A or B)

### 21. Weather and how it was

`ja-en:n5:weather`

- Words 1: 天気（てんき）、雨（あめ）、雪（ゆき）、風（かぜ）、空（そら）、山（やま）
- Words 2: 寒い（さむい）、涼しい（すずしい）、暖かい（あたたかい）、温い（ぬるい）、熱い（あつい）、暑い（あつい）
- Words 3: 来週（らいしゅう）、毎週（まいしゅう）、今月（こんげつ）、先月（せんげつ）、来月（らいげつ）、毎月（まいげつ）、毎月（まいつき）
- Kanji: 天 雨
- Grammar: `i-adjective-past`: Adj-かった／Adj-くなかった (i-adjectives, past)
- Grammar: `na-adjective-past`: Adj でした／Adj じゃ ありませんでした (na-adjectives, past)

### 22. Food and tastes

`ja-en:n5:tastes`

- Words 1: 肉（にく）、牛肉（ぎゅうにく）、豚肉（ぶたにく）、とり肉（とりにく）、魚（さかな）、バター
- Words 2: 飴（あめ）、甘い（あまい）、辛い（からい）、まずい、おいしい、冷たい（つめたい）
- Words 3: 明るい（あかるい）、暗い（くらい）、いい、悪い（わるい）、若い（わかい）、易しい（やさしい）、難しい（むずかしい）
- Grammar: `amari-nai`: あまり／ぜんぜん + negative (not very, not at all)
- Grammar: `no-pronoun`: Noun の (mine, the one of (noun replaced by の))

### 23. Asking for help

`ja-en:n5:requests`

- Words 1: 入れる（いれる）、出す（だす）、切る（きる）、押す（おす）、引く（ひく）、開ける（あける）、閉める（しめる）
- Words 2: 貼る（はる）、返す（かえす）、渡す（わたす）、見せる（みせる）、並べる（ならべる）、並ぶ（ならぶ）、上げる（あげる）
- Kanji: 入 出
- Grammar: `te-form`: Verb-て (the te-form)
- Grammar: `te-kudasai`: Verb-て ください (please do)

### 24. What are you doing?

`ja-en:n5:right-now`

- Words 1: 言う（いう）、話す（はなす）、聞く（きく）、観る（みる）、書く（かく）、呼ぶ（よぶ）、頼む（たのむ）
- Words 2: 絵（え）、地図（ちず）、図書館（としょかん）、雑誌（ざっし）、新聞（しんぶん）、手紙（てがみ）
- Words 3: 葉書（はがき）、切手（きって）、封筒（ふうとう）、写真（しゃしん）、話（はなし）、外国（がいこく）
- Kanji: 話 聞 書
- Grammar: `te-imasu`: Verb-て います (is doing; a state)

### 25. May I?

`ja-en:n5:rules`

- Words 1: たばこ、マッチ、フォーク、スプーン、カップ、お皿（おさら）、ちゃわん
- Words 2: 締める（しめる）、弾く（ひく）、撮る（とる）、無くす（なくす）、吸う（すう）、はく、かかる
- Words 3: 電話（でんわ）、傘（かさ）、財布（さいふ）、箱（はこ）、花（はな）、花瓶（かびん）、灰皿（はいざら）
- Grammar: `te-mo-ii`: Verb-て も いいです (may; it is fine to)
- Grammar: `te-wa-ikenai`: Verb-て は いけません (must not)

### 26. Getting ready

`ja-en:n5:getting-ready`

- Words 1: お風呂（おふろ）、ふろ、シャワー、テーブル、ストーブ、冷蔵庫（れいぞうこ）、電気（でんき）
- Words 2: 服（ふく）、洋服（ようふく）、背広（せびろ）、上着（うわぎ）、ワイシャツ、セーター
- Words 3: スカート、ズボン、帽子（ぼうし）、靴（くつ）、靴下（くつした）
- Kanji: 電
- Grammar: `te-kara`: Verb-て から (after doing)
- Grammar: `de-means`: Noun で Verb (by means of, using)

### 27. Describing people and things

`ja-en:n5:describing`

- Words 1: お兄さん（おにいさん）、姉（あね）、お姉さん（おねえさん）、弟（おとうと）、妹（いもうと）、兄弟（きょうだい）
- Words 2: 色（いろ）、赤（あか）、赤い（あかい）、青（あお）、青い（あおい）、白（しろ）、白い（しろい）
- Words 3: 黒（くろ）、黒い（くろい）、黄色（きいろ）、黄色い（きいろい）、茶色（ちゃいろ）、緑（みどり）
- Kanji: 白 名
- Grammar: `adjective-te`: Adj-くて／Adj-で (joining adjectives)

## N5 Part 3: Saying more (units 28 to 42)

195 words, 18 kanji, 26 grammar points.

### 28. Reasons and contrasts

`ja-en:n5:reasons`

- Words 1: 忙しい（いそがしい）、楽しい（たのしい）、つまらない、おもしろい、かわいい、危ない（あぶない）
- Words 2: そうして、それから、しかし、でも、また
- Words 3: 次（つぎ）、大勢（おおぜい）、毎日（まいにち）、ほんとう、先（さき）、後（あと）、方（かた）
- Kanji: 毎
- Grammar: `ga-but`: Sentence が、Sentence (but)
- Grammar: `kara-reason`: Sentence から、Sentence (because, so)

### 29. Gifts and guests

`ja-en:n5:gifts`

- Words 1: こちら、そちら、あちら、どちら、こっち
- Words 2: 伯父さん（おじさん）、伯母さん（おばさん）、叔父さん（おじさん）、叔母さん（おばさん）、お爺さん（おじいさん）、お祖父さん（おじいさん）
- Grammar: `ageru-morau`: Noun に あげます／もらいます／くれます (give and receive)
- Grammar: `kochira-sochira`: こちら／そちら／あちら／どちら (polite: this/that way, this person, which way)

### 30. The body

`ja-en:n5:body`

- Words 1: 体（からだ）、頭（あたま）、顔（かお）、目（め）、耳（みみ）、鼻（はな）、口（くち）
- Words 2: 歯（は）、手（て）、足（あし）、おなか、背（せ）、声（こえ）
- Grammar: `nai-form`: Verb-ない (plain negative)
- Grammar: `nai-de-kudasai`: Verb-ない で ください (please do not)

### 31. Health and life events

`ja-en:n5:health`

- Words 1: 病気（びょうき）、風邪（かぜ）、薬（くすり）、痛い（いたい）、元気（げんき）、丈夫（じょうぶ）
- Words 2: 料理（りょうり）、結婚（けっこん）、死ぬ（しぬ）、生まれる（うまれる）、疲れる（つかれる）、困る（こまる）
- Kanji: 気
- Grammar: `plain-present`: Verb-dictionary form (plain present, dictionary form)
- Grammar: `mae-ni`: Verb-dictionary + まえに／Noun の まえに (before doing)

### 32. Studying

`ja-en:n5:study`

- Words 1: 勉強（べんきょう）、練習（れんしゅう）、質問（しつもん）、問題（もんだい）、答える（こたえる）、教える（おしえる）、習う（ならう）
- Words 2: 覚える（おぼえる）、テスト、作文（さくぶん）、文章（ぶんしょう）、漢字（かんじ）、英語（えいご）
- Kanji: 語 読
- Grammar: `ta-form`: Verb-た (plain past)
- Grammar: `ato-de`: Verb-た あとで／Noun の あとで (after doing)

### 33. Things I want

`ja-en:n5:wishes`

- Words 1: はし、眼鏡（めがね）、荷物（にもつ）、物（もの）、せっけん、コピー
- Words 2: 汚い（きたない）、煩い（うるさい）、丸い（まるい）、円い（まるい）、欲しい（ほしい）、よい
- Kanji: 円
- Grammar: `tai`: Verb-stem + たい (want to do)
- Grammar: `ga-hoshii`: Noun が ほしい (want a thing)

### 34. Hobbies and skills

`ja-en:n5:skills`

- Words 1: 飛ぶ（とぶ）、泳ぐ（およぐ）、出かける（でかける）、出る（でる）、入る（はいる）、行く（ゆく）
- Words 2: スポーツ、ペット、音楽（おんがく）、歌（うた）、パーティー、プール
- Grammar: `ga-jouzu`: Noun が じょうず／へた です (good at, bad at)
- Grammar: `ga-dekiru`: Noun が できます (can do)

### 35. Town and country

`ja-en:n5:town`

- Words 1: 公園（こうえん）、交番（こうばん）、大使館（たいしかん）、町（まち）、村（むら）、国（くに）
- Words 2: 戸（と）、門（もん）、エレベーター、お手洗い（おてあらい）、トイレ、家庭（かてい）
- Kanji: 国 外 右 左
- Grammar: `ga-wakaru`: Noun が わかります (understand)

### 36. Years and seasons

`ja-en:n5:years`

- Words 1: 今年（ことし）、去年（きょねん）、来年（らいねん）、毎年（まいとし）、毎年（まいねん）、一昨年（おととし）、さ来年（さらいねん）
- Words 2: 時計（とけい）、春（はる）、夏（なつ）、秋（あき）、冬（ふゆ）、夏休み（なつやすみ）、休み（やすみ）
- Kanji: 年
- Grammar: `dake`: Noun だけ (only)

### 37. Things that change

`ja-en:n5:changes`

- Words 1: 開く（あく）、閉まる（しまる）、消す（けす）、消える（きえる）、つける、かける、差す（さす）
- Words 2: 曇る（くもる）、降る（ふる）、吹く（ふく）、咲く（さく）、鳴く（なく）
- Grammar: `ni-naru`: Noun／Adj-く／Adj-に なります (become)
- Grammar: `adjective-adverb`: Adj-く／Adj-に + Verb (adjective as adverb)

### 38. Already and not yet

`ja-en:n5:already`

- Words 1: もう、もう一度（もういちど）、まだ、もっと、より、など、ほか
- Words 2: 座る（すわる）、始まる（はじまる）、終わる（おわる）、終る（おわる）、違う（ちがう）、忘れる（わすれる）
- Grammar: `mou-mada`: もう／まだ (already, yet, still)
- Grammar: `nakatta`: Verb-なかった (plain past negative; new page)

### 39. Comparing

`ja-en:n5:comparing`

- Words 1: 軽い（かるい）、広い（ひろい）、狭い（せまい）、厚い（あつい）、薄い（うすい）、太い（ふとい）、細い（ほそい）
- Words 2: 強い（つよい）、弱い（よわい）、早い（はやい）、速い（はやい）、遅い（おそい）、近い（ちかい）、遠い（とおい）
- Kanji: 高 長
- Grammar: `yori`: A は B より Adj (A is more ... than B)
- Grammar: `hou-ga`: A の ほうが Adj (A is the more...)

### 40. Nature and animals

`ja-en:n5:nature`

- Words 1: 川（かわ）、河（かわ）、海（うみ）、池（いけ）、木（き）、犬（いぬ）
- Words 2: 猫（ねこ）、鳥（とり）、動物（どうぶつ）、晴れ（はれ）、曇り（くもり）、晴れる（はれる）
- Kanji: 山 川
- Grammar: `ichiban`: いちばん + Adj (the most)
- Grammar: `onaji`: Noun と おなじ です (the same as)

### 41. Opinions

`ja-en:n5:opinions`

- Words 1: カレー、そば、塩（しお）、砂糖（さとう）、しょうゆ、牛乳（ぎゅうにゅう）
- Words 2: ラジオカセット、ラジカセ、テープ、テープレコーダー、レコード、フィルム、カレンダー
- Grammar: `to-omou`: Plain form と おもいます／いいます (I think that / say that)

### 42. Directions and guesses

`ja-en:n5:directions`

- Words 1: 北（きた）、南（みなみ）、東（ひがし）、西（にし）、角（かど）、まっすぐ、たて
- Words 2: 降りる（おりる）、着く（つく）、渡る（わたる）、曲る（まがる）、登る（のぼる）、止まる（とまる）、走る（はしる）
- Kanji: 東 西 南 北
- Grammar: `deshou`: Sentence でしょう (probably)
