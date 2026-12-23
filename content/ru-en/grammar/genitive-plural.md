---
key: ru:grammar:genitive-plural
level: A1
pattern: пять книг, мно́го домо́в
meaning: the genitive plural
themes:
  - cases
  - nouns
formation:
  - wordType: masculine, consonant
    form: -ов
    example: мно́го домо́в, пять столо́в
  - wordType: masculine -ь; ж, ч, ш, щ
    form: -ей
    example: рубле́й, враче́й
  - wordType: feminine -а, neuter -о
    form: no ending
    example: пять книг, мно́го слов
  - wordType: feminine -ь
    form: -ей
    example: пять ноче́й
  - wordType: with о or е put in
    form: -ок, -ек
    example: су́мок, де́вушек, о́кон
detection:
  - - pos:
        - number
    - pos:
        - noun
        - genitive
        - p
  - - base: много
    - pos:
        - noun
        - genitive
        - p
  - - base: сколько
    - pos:
        - noun
        - genitive
        - p
---

The genitive plural comes after 5 and up, and after **мно́го, ма́ло, ско́лько** and **нет** when you mean several things.

- **-ов** for most masculine words: **пять домо́в, мно́го городо́в**
- **-ей** after a soft sign and after **ж, ч, ш, щ**: **де́сять рубле́й, мно́го враче́й**
- **nothing** for words in **-а** and **-о**: **кни́га, пять книг; сло́во, мно́го слов**

When two consonants are left at the end, an **о** or **е** often comes between them: **су́мка, су́мок; окно́, о́кон; де́вушка, де́вушек; сестра́, сестёр**.

Some to learn: **мно́го люде́й** (people), **мно́го дете́й** (children), **мно́го друзе́й** (friends), **пять бра́тьев** (brothers), and **пять раз** (times).

**Ско́лько у вас дете́й?** How many children do you have?
