---
key: ru:grammar:possessives
level: A1
pattern: мой, моя́, моё, мои́
meaning: my, your, our; his, her, their
themes:
  - pronouns
formation:
  - wordType: masculine
    form: мой, твой, наш, ваш
    example: мой брат
  - wordType: feminine
    form: моя́, твоя́, на́ша, ва́ша
    example: моя́ сестра́
  - wordType: neuter
    form: моё, твоё, на́ше, ва́ше
    example: моё и́мя
  - wordType: more than one
    form: мои́, твои́, на́ши, ва́ши
    example: мои́ роди́тели
  - wordType: 'his, her, their: no change'
    form: его́, её, их
    example: его́ дом, его́ кни́га
detection:
  - - base: мой
    - pos:
        - noun
  - - base: твой
    - pos:
        - noun
  - - base: наш
    - pos:
        - noun
  - - base: ваш
    - pos:
        - noun
---

"My" and "your" follow the noun, not the owner: **мой брат**, **моя́ сестра́**, **моё я́блоко**, **мои́ де́ти**. A man and a woman both say **моя́ сестра́**.

**Твой** goes with **ты**, **ваш** with **вы**.

**Его́** (his), **её** (her) and **их** (their) never change: **его́ брат, его́ сестра́, его́ де́ти**.

- Э́то моя́ подру́га. This is my friend (a woman).
- Где ва́ши де́ти? Where are your children?

**Чей?** asks "whose?" and follows the noun in the same way: **Чей э́то дом? Чья э́то кни́га? Чьё э́то я́блоко? Чьи э́то де́ти?**
