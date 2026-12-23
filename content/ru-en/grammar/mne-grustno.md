---
key: ru:grammar:mne-grustno
level: A2
pattern: мне гру́стно, мне ску́чно
meaning: how somebody feels
themes:
  - sentences
  - feelings
formation:
  - wordType: how somebody feels
    form: dative + -о
    example: Мне гру́стно.
  - wordType: past, future
    form: бы́ло, бу́дет
    example: Мне бы́ло ску́чно.
  - wordType: with a verb
    form: dative + -о + infinitive
    example: Мне ску́чно сиде́ть до́ма.
  - wordType: sorry for
    form: жа́лко + accusative
    example: Мне жа́лко соба́ку.
detection:
  - - pos:
        - pronoun
        - dative
    - pos:
        - adverb
  - - pos:
        - noun
        - dative
    - pos:
        - adverb
---

Many feelings work like **мне хо́лодно**: the person is in the dative, the feeling ends in **-о**.

- Мне **гру́стно**. I am sad.
- Де́тям **ве́село**. The children are having fun.
- Нам **ску́чно**. We are bored.
- Ему́ **стра́шно**. He is afraid.

Past **бы́ло**, future **бу́дет**: **Мне бы́ло ве́село. Тебе́ бу́дет ску́чно.**

Add a verb in the infinitive for "it is … to": **Мне ску́чно сиде́ть до́ма. Стра́шно идти́ одному́.**

Mind the difference: **Он ску́чный** is "He is boring", but **Ему́ ску́чно** "He is bored".

**Жа́лко** takes the accusative: **Мне жа́лко э́ту соба́ку.** I feel sorry for this dog.

"To miss somebody" is a verb: **Я скуча́ю по ма́ме.** (по + dative)
