# JLPT level lists

JLPT Resources by Jonathan Waller (tanos.co.uk), CC BY. The site's "Use my data!" page licenses
everything on it not for sale under Creative Commons "BY" and asks for credit to the site,
preferably with a link: <http://www.tanos.co.uk/jlpt/>. The source states "CC BY" without a
version; see the Creative Commons licences at <https://creativecommons.org/licenses/>.

tanos.co.uk no longer resolves, so this is a parsed copy of its pages as archived by the Wayback
Machine (FR-233). The importer reads only these files and makes no network request. The pages
say "Updated: November 21, 2010", which is the `version` in `manifest.json`.

| File           | Wayback Machine snapshot                                                              | Entries |
| -------------- | ------------------------------------------------------------------------------------- | ------- |
| `N5-kanji.txt` | <https://web.archive.org/web/20200806005029/http://www.tanos.co.uk/jlpt/jlpt5/kanji/> | 79      |
| `N5-words.tsv` | <https://web.archive.org/web/20200728231522/http://www.tanos.co.uk/jlpt/jlpt5/vocab/> | 687     |
| `N4-kanji.txt` | <https://web.archive.org/web/20200716184232/http://www.tanos.co.uk/jlpt/jlpt4/kanji/> | 166     |
| `N4-words.tsv` | <https://web.archive.org/web/20200629172633/http://www.tanos.co.uk/jlpt/jlpt4/vocab/> | 581     |
| `N3-kanji.txt` | <https://web.archive.org/web/20200724122309/http://www.tanos.co.uk/jlpt/jlpt3/kanji/> | 367     |
| `N3-words.tsv` | <https://web.archive.org/web/20200629172607/http://www.tanos.co.uk/jlpt/jlpt3/vocab/> | 1556    |

N5 and N4 fetched 2026-11-12, N3 saved by the owner on 2026-12-22. The vocabulary pages have 669
(N5), 582 (N4) and 1803 (N3) rows; rows listing alternatives give more than one entry here, and
some rows are left out (below).

## Format

- `manifest.json`: version, licence and attribution (stored on every import run, NFR-62), and
  `levels` from easiest to hardest. The configured level ceiling must be one of them; levels
  after it are skipped. A level without files here is not committed yet.
- `<level>-kanji.txt`: one kanji per line, the Kanji column of the kanji page.
- `<level>-words.tsv`: `written<TAB>reading` per line, from the Kanji and Hiragana columns of
  the vocabulary page. A word with no kanji has its reading as its written form. A row listing
  alternatives (`川/河`, `きゅう / く`, `じゅう  とお`) became one line per written form and
  reading pair, without duplicates. The English column is not kept.

## Fixes to the source rows

| Level | Page row                                                                   | Here                                                                                                              |
| ----- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| N5    | 明い あかるい                                                              | 明るい あかるい (typo)                                                                                            |
| N5    | 伯父/叔父 おじいさん                                                       | お祖父さん/お爺さん おじいさん (wrong kanji)                                                                      |
| N5    | 伯父/叔父 おじさん                                                         | 伯父さん/叔父さん おじさん (missing さん)                                                                         |
| N5    | より、ほう より、ほう                                                      | より, ほう (two words)                                                                                            |
| N5    | コピーする コピーする                                                      | コピー (する dropped)                                                                                             |
| N5    | 散歩 さんぽする, 掃除 そうじする, 勉強 べんきょうする, 練習 れんしゅうする | readings without する                                                                                             |
| N5    | 曲る まがる                                                                | 曲がる まがる (usual modern spelling)                                                                             |
| N4    | 堅/硬/固い かたい                                                          | 堅い/硬い/固い かたい (shorthand expanded)                                                                        |
| N4    | お・金持ち かねもち/おかねもち                                             | 金持ち かねもち, お金持ち おかねもち (two words)                                                                  |
| N4    | 明日 あす・あした                                                          | 明日 あす (あした is in N5)                                                                                       |
| N4    | けんか・する, チェック・する                                               | けんか, チェック (する dropped)                                                                                   |
| N4    | 遠慮, 故障, 生活, 生産, 退院, 入院, 入学, 拝見 with readings ending ・する | readings without ・する                                                                                           |
| N4    | 落る, 集る, 決る, 楽む, 起す, 落す, 答, 上る あがる, 下る さがる           | 落ちる, 集まる, 決まる, 楽しむ, 起こす, 落とす, 答え, 上がる, 下がる (usual modern spelling; owner decision, #97) |
| N4    | 電報, 汽車, ステレオ, ワープロ                                             | left out as dated (owner decision, #97)                                                                           |

## N3: rows changed or left out

The N3 page repeats many easier words, and an entry here takes this list's level even when the
word is on the supplementary list (FR-234). So a word that N5, N4 or the supplementary list already
has is left out (#100). The choices marked "draft" wait for the owner's approval of the N3 plan.

**Changed**

- Broken rows: さ きょか is 許可, お じき is じき, 計 かたち is 形 (in N4).
- Modern spelling: 曇, 祭, 釣, 支払, 年寄 and 濠 are 曇り, 祭り, 釣り, 支払い, 年寄り and 堀.
- する, な and the second reading in brackets are dropped as for N5 and N4 (案内 あんない・する, 陽気な,
  熱中する, 二十（歳）).
- Usually written in kana, so listed in kana (draft): 従兄弟, 否, 言わば, 兎, 居る, 籠, 被る, 下さる, 諺, 塵, 頃, 更に, 猿, 直に じかに, 叱る, 随分, 既に, 所為, 精々, 偶々, 遂に, 掴む, 繋ぐ, 辛い つらい, 出来るだけ, 共に, 何でも, 何とか, 鼠, 紐, 埃, 程, 先ず, 寧ろ, 様, 止す, 僅か, 噂, 贅沢, 咳.

**Left out**

- Already in N5, N4 or the supplementary list: 暖かい あたたかい, ありがとう, いつも, 後ろ うしろ, 川 かわ, 河 かわ, 九 きゅう, 九 く, キロ, 曇り くもり, 月曜日 げつようび, ここ, この, 散歩 さんぽ, 四 し, 四 よん, 七 しち, 七 なな, 十 じゅう, 掃除 そうじ, そして, その, それ, 月 つき, できる, では, でも, 十 とお, 土曜日 どようび, どれ, どんな, 何 なに, 二十歳 はたち, 勉強 べんきょう, ほか, ほんとう, 丸い まるい, 木曜日 もくようび, よい, 練習 れんしゅう, コピー, ビール, 嘘 うそ, 馬 うま, うまい, 嬉しい うれしい, 運転 うんてん, 遠慮 えんりょ, 起こる おこる, 泳ぎ およぎ, 海外 かいがい, 外出 がいしゅつ, 飼う かう, 描く かく, 硬い かたい, 形 かたち, かなり, 考え かんがえ, 帰宅 きたく, 気に入る きにいる, 緊張 きんちょう, 暮らす くらす, 健康 けんこう, 故障 こしょう, 幸せ しあわせ, 修理 しゅうり, 出身 しゅっしん, 出発 しゅっぱつ, 準備 じゅんび, 冗談 じょうだん, 少年 しょうねん, 食事 しょくじ, 信じる しんじる, 心配 しんぱい, ずっと, 全て すべて, すみません, すると, 成功 せいこう, 生産 せいさん, 絶対 ぜったい, 全然 ぜんぜん, そう, 育つ そだつ, 滞在 たいざい, だから, 助ける たすける, ただ, 旅 たび, 黙る だまる, 誕生 たんじょう, 違い ちがい, 遅刻 ちこく, 昼食 ちゅうしょく, 調子 ちょうし, 釣り つり, 到着 とうちゃく, 通り とおり, 時 とき, 得意 とくい, 突然 とつぜん, 苦手 にがて, 入学 にゅうがく, 離れる はなれる, 秘密 ひみつ, 普段 ふだん, 全く まったく, 守る まもる, 無駄 むだ, 床 ゆか, ゆっくり, よろしく, 列車 れっしゃ, クリスマス, コンピューター, スープ, チーズ, レポート, いえ, ゲーム, ジュース, スキー, ミルク, ワイン.
- The same word as an easier one in another spelling or a longer or shorter form: 浴びる あびる, 余り あまり, 有る ある, あんまり, 幾つ いくつ, 幾ら いくら, 椅子 いす, 頂く いただく, 一番 いちばん, 内 うち, 御 お, お腹 おなか, お昼 おひる, 掛かる かかる, 罹る かかる, 鍵 かぎ, 火曜 かよう, 彼等 かれら, 金曜 きんよう, 月曜 げつよう, 喧嘩 けんか, 事 こと, すごい, すてき, 為る する, 側 そば, 大抵 たいてい, 大変 たいへん, 唯 ただ, 縦 たて, 多分 たぶん, 駄目 だめ, 付ける つける, 土曜 どよう, 等 など, 為る なる, 成る なる, 何で なんで, 日曜 にちよう, 濡れる ぬれる, 値段 ねだん, 履く はく, 独り ひとり, 風呂 ふろ, 方 ほう, 褒める ほめる, 又 また, 未だ まだ, 真っ直ぐ まっすぐ, 皆 みんな, 木曜 もくよう, 勿論 もちろん, 貰う もらう, 宜しい よろしい, 立派 りっぱ.
- The same word as another N3 entry, or a clash with one: 現す あらわす, 或 ある, 下す おろす, 度 たび, 球 たま, 弾 たま, 務め つとめ, 無し なし, 尤も もっとも, 基 もと.
- A second reading that is rare, formal or belongs to an easier word (draft): 行き いき, 市 いち, 魚 うお, 得る うる, 描く えがく, 今日 こんにち, 年月 としつき, 日本 にっぽん, 後 のち, 梅雨 ばいう, 灯 ひ, 品 ひん, 打つ ぶつ, 方々 ほうぼう, 頬 ほほ, 間 ま, 明後日 みょうごにち, 綿 めん, 文字 もんじ, 言う ゆう, 夜 よ.
- Mostly a prefix, a suffix or part of longer words (draft): 可 か, 学 がく, 上 かみ, 球 きゅう, 極 きょく, 訓 くん, 下 げ, 下 しも, 小 しょう, 上 じょう, 州 す, 数 すう, 正 せい, 善 ぜん, 他 た, 宅 たく, 対 つい, 日 にち, 値 ね, 能 のう, 軒 のき, 原 はら, 不 ふ, 無 ぶ, 分 ぶ, 密 みつ, 無 む.
- Taught as grammar: よると, かもしれない.
- Dated (draft): 停留所 ていりゅうじょ, 銅貨 どうか, オーバー, タイプライター.
- Rough or upsetting (draft): おまえ, 食う くう, 自殺 じさつ, 馬鹿 ばか, 轢く ひく.

## Adding a level

Save the level's kanji and vocabulary pages from the Wayback Machine, write the two files in the
format above, list the snapshots and any fixes here, then raise `LEVEL_CEILING` and run the
import again.

Only raising the ceiling is supported (SDD section 10): lowering `LEVEL_CEILING` does not remove
levels or words already imported.
