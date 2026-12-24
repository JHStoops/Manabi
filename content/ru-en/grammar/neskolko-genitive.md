---
key: ru:grammar:neskolko-genitive
level: A2
pattern: не́сколько дней, мно́го но́вых люде́й
meaning: several and many with adjectives
themes:
  - numbers
  - cases
formation:
  - wordType: several
    form: не́сколько + genitive plural
    example: не́сколько дней
  - wordType: with an adjective
    form: -ых, -их
    example: не́сколько но́вых слов
  - wordType: in a sentence
    form: verb in -о or plural
    example: Пришло́ не́сколько челове́к.
  - wordType: people
    form: не́сколько челове́к
    example: мно́го люде́й
detection:
  - - base: несколько
    - pos:
        - genitive
  - - base: много
    - pos:
        - adjective
        - genitive
---

**Не́сколько** means "several, a few". Like **мно́го, ма́ло** and **ско́лько** it wants the genitive plural.

- **не́сколько дней** several days
- **не́сколько после́дних дней** the last few days
- **не́сколько хоро́ших друзе́й** a few good friends

Count people with **челове́к** after numbers and **не́сколько**, with **люде́й** after **мно́го, ма́ло**:

- **не́сколько челове́к, пять челове́к**, but **мно́го люде́й**.

As the subject it likes the verb in **-о**: **Пришло́ не́сколько челове́к.** Several people came.

Things you cannot count stay in the singular: **мно́го воды́, ма́ло вре́мени**; there you say **немно́го**, not не́сколько: **немно́го воды́**.
