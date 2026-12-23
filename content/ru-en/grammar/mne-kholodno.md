---
key: ru:grammar:mne-kholodno
level: A1
pattern: мне хо́лодно
meaning: I am cold
themes:
  - sentences
  - pronouns
formation:
  - wordType: I, you
    form: мне, тебе́
    example: Мне хо́лодно.
  - wordType: he, she
    form: ему́, ей
    example: Ей жа́рко.
  - wordType: we, you, they
    form: нам, вам, им
    example: Вам не хо́лодно?
detection:
  - - base: я
      pos:
        - dative
    - base: холодно
  - - base: ты
      pos:
        - dative
    - base: холодно
  - - base: вы
      pos:
        - dative
    - base: холодно
  - - base: он
      pos:
        - dative
    - base: холодно
  - - base: она
      pos:
        - dative
    - base: холодно
  - - base: я
      pos:
        - dative
    - base: жарко
---

To say how a person feels, put the person in a new form, the **dative**, before the word in **-о**. Literally it is "to me it is cold".

- Мне хо́лодно. I am cold.
- Тебе́ не жа́рко? Aren't you hot?
- Ей тепло́. She is warm.

The forms are **мне, тебе́, ему́, ей, нам, вам, им**. You will need them often: the next units use them for giving, liking and having to do something.

**Я холо́дный** is a mistake here: it would mean that you are cold to the touch, or a cold person.
