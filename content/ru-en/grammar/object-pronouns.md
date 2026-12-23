---
key: ru:grammar:object-pronouns
level: A1
pattern: меня́, тебя́, его́, её
meaning: me, you, him, her
themes:
  - pronouns
  - cases
formation:
  - wordType: я, ты
    form: меня́, тебя́
    example: Он ви́дит меня́.
  - wordType: он, она́
    form: его́, её
    example: Я зна́ю его́.
  - wordType: мы, вы
    form: нас, вас
    example: Они́ ждут нас.
  - wordType: они́
    form: их
    example: Мы ждём их.
  - wordType: кто, что
    form: кого́, что
    example: Кого́ ты ждёшь?
detection:
  - - base: я
      pos:
        - accusative
    - pos:
        - verb
  - - pos:
        - verb
    - base: я
      pos:
        - accusative
  - - pos:
        - verb
    - base: он
      pos:
        - accusative
  - - pos:
        - verb
    - base: она
      pos:
        - accusative
  - - pos:
        - verb
    - base: мы
      pos:
        - accusative
  - - pos:
        - verb
    - base: ты
      pos:
        - accusative
---

As objects, the pronouns are **меня́, тебя́, его́, её, нас, вас, их**. You know most of them from **Меня́ зову́т…** ("they call me").

- Ты слу́шаешь меня́? Are you listening to me?
- Я люблю́ тебя́. I love you.
- Где А́нна? Ты её ви́дишь? Where is Anna? Do you see her?

The pronoun often stands before the verb: **Я вас слу́шаю.** After the verb is fine too.

**Его́** and **её** stand for things as well: Э́то но́вая пе́сня. Ты **её** зна́ешь? Do you know it?

**Ви́деть** has a **ж** in one form: **я ви́жу**, but **ты ви́дишь**. **Смотре́ть** and **слу́шать** need no "at" or "to": **смотре́ть фильм**, **слу́шать му́зыку**.
