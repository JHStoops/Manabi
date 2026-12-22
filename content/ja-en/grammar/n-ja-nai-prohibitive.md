---
key: ja:grammar:n-ja-nai-prohibitive
level: N3
pattern: 'Verb-dictionary + んじゃない'
meaning: "don't do that (scolding)"
themes: [requests]
# Only where a statement ends: 行くんじゃない？ and 行くんじゃないの？ are questions.
# The よ variant also matches よね？ tag questions; over-detection only makes a sentence challenging.
detection:
  - [
      { pos: [動詞] },
      { base: ん, pos: [名詞, 非自立] },
      { base: じゃ },
      { base: ない },
      { surface: 。 },
    ]
  - [
      { pos: [動詞] },
      { base: ん, pos: [名詞, 非自立] },
      { base: じゃ },
      { base: ない },
      { surface: ！ },
    ]
  - [
      { pos: [動詞] },
      { base: ん, pos: [名詞, 非自立] },
      { base: じゃ },
      { base: ない },
      { base: よ },
    ]
---

んじゃない after the dictionary form can scold someone: ここで 走るんじゃない, "don't run in here!" The voice falls at the end. It is what a parent says to a child, so do not use it to a customer or your boss.

With a rising voice it is a question instead: 行くんじゃない？ means "they will go, don't you think?"

- ここで 走るんじゃない。 Don't run in here!
- うそを つくんじゃない。 Don't tell lies!
- 遅れるんじゃないよ。 Don't be late.
