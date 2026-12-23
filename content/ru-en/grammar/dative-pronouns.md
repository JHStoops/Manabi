---
key: ru:grammar:dative-pronouns
level: A1
pattern: мне, тебе́, ему́, ей
meaning: to me, to you, to him, to her
themes:
  - pronouns
  - cases
formation:
  - wordType: я, ты
    form: мне, тебе́
    example: Он дал мне кни́гу.
  - wordType: он, она́
    form: ему́, ей
    example: Я помо́г ей.
  - wordType: мы, вы
    form: нам, вам
    example: Он сказа́л нам.
  - wordType: они́
    form: им
    example: Мы позвони́ли им.
  - wordType: кто
    form: кому́
    example: Кому́ ты звони́шь?
detection:
  - - pos:
        - verb
    - base: я
      pos:
        - dative
  - - pos:
        - verb
    - base: ты
      pos:
        - dative
  - - pos:
        - verb
    - base: он
      pos:
        - dative
  - - pos:
        - verb
    - base: она
      pos:
        - dative
  - - pos:
        - verb
    - base: мы
      pos:
        - dative
  - - pos:
        - verb
    - base: вы
      pos:
        - dative
---

You met these forms in **мне хо́лодно**. With a verb they are the person who gets something.

- Он дал мне ключ. He gave me a key.
- Я вам позвоню́. I'll call you.
- Кому́ ты пи́шешь? Who are you writing to?

The pronoun usually stands right after or right before the verb: **Она́ мне помога́ет** and **Она́ помога́ет мне** are both good.

Compare the two sets: **Я ви́жу его́** (I see him: accusative) and **Я помога́ю ему́** (I help him: dative).

**Ребя́та** is what you call a group of friends or children: **Ребя́та, вам помо́чь?** Guys, can I help you?

**Моро́женое** and **пиро́жное** look like adjectives, and they change like adjectives.
