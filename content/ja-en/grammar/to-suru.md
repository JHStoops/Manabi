---
key: ja:grammar:to-suru
level: N3
pattern: Plain form + とする
meaning: suppose that
themes: [connecting]
# After だ or a verb only, so 友達とする ("do with a friend") is not matched.
detection:
  - [{ base: だ, pos: [助動詞] }, { base: と, pos: [助詞, 格助詞] }, { base: する }]
  - [{ pos: [動詞] }, { base: と, pos: [助詞, 格助詞] }, { base: する }]
---

とする after the plain form sets up a case: "suppose that ...". It is common before a question or an explanation: 今、百万円 あると します。何を 買いますか。

Nouns and な-adjectives need だ: あなたが 医者だと します。 The た-form can be used for a case in the future too: 明日 雨が 降ったと します。 In として it joins the next part: "assuming that".

- ここに 十人 いると します。 Suppose there are ten people here.
- あなたが 医者だと します。 Suppose you are a doctor.
- 明日 雨が 降ったと します。 Suppose it rained tomorrow.
