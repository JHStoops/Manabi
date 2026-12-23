---
key: ru:grammar:kakoy-exclamation
level: A2
pattern: Како́й смешно́й! Как гру́стно!
meaning: exclamations
themes:
  - sentences
  - adjectives
formation:
  - wordType: with a noun
    form: Како́й, кака́я, како́е, каки́е …!
    example: Кака́я краси́вая улы́бка!
  - wordType: with an adjective alone
    form: Како́й …!
    example: Како́й он смешно́й!
  - wordType: with an adverb or a verb
    form: Как …!
    example: Как гру́стно! Как он поёт!
  - wordType: so
    form: тако́й + adjective; так + adverb
    example: Он тако́й смешно́й!
detection:
  - - base: какой
    - pos:
        - adjective
  - - base: как
    - pos:
        - adverb
---

English "What a …!" and "How …!" are **како́й** and **как**.

- before a noun, or an adjective: **Како́й, кака́я, како́е, каки́е** agree.
  **Кака́я краси́вая улы́бка! Како́й ты до́брый!**
- before an adverb in **-о**, or with a verb: **как** never changes.
  **Как гру́стно! Как хорошо́ она́ поёт!**

The same split holds for "so":

- **тако́й** + adjective: **Он тако́й смешно́й!** He is so funny!
- **так** + adverb or verb: **Мне так гру́стно! Я так уста́л!**

There is no article to worry about: **Како́й день!** What a day!

The voice rises on the word that matters and then falls.
