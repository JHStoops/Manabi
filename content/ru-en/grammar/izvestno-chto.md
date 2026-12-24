---
key: ru:grammar:izvestno-chto
level: B1
pattern: изве́стно, что; сообщи́ли, что
meaning: who says so
themes:
  - sentences
  - conjunctions
  - adverbs
formation:
  - wordType: it is known
    form: изве́стно, что + sentence
    example: Изве́стно, что он прав.
  - wordType: known to somebody
    form: dative
    example: Мне э́то неизве́стно.
  - wordType: clear, interesting
    form: я́сно, интере́сно, поня́тно
    example: Я́сно, что он уста́л.
  - wordType: in detail
    form: подро́бно
    example: рассказа́ть подро́бно
detection:
  - - base: известно
  - - base: известный
      pos:
        - adjective
  - - base: неизвестно
---

A whole sentence can hang on a short word in **-о** and **что**:

- **Изве́стно, что** вода́ нужна́ всем. It is known that everybody needs water.
- **Неизве́стно, где** он живёт. It isn't known where he lives.
- **Я́сно, что** он уста́л. It's clear that he is tired.

The person who knows is in the **dative**: **Нам ничего́ не изве́стно.** We know nothing about it. **Как вам изве́стно,** as you know,

There is always a **comma** before **что, где, когда́, кто**.

News verbs: **взгляну́ть на** + accusative (glance at): **взгляни́те на э́ти да́нные!**; **влия́ние на** + accusative (influence on): **влия́ние телеви́дения на дете́й**.
