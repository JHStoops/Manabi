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

Fetched 2026-11-12. The vocabulary pages have 669 (N5) and 582 (N4) rows; rows listing
alternatives give more than one entry here, and four rows are left out (below).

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

## Adding a level

Save the level's kanji and vocabulary pages from the Wayback Machine, write the two files in the
format above, list the snapshots and any fixes here, then raise `LEVEL_CEILING` and run the
import again.

Only raising the ceiling is supported (SDD section 10): lowering `LEVEL_CEILING` does not remove
levels or words already imported.
