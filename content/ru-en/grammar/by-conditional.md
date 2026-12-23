---
key: ru:grammar:by-conditional
level: A2
pattern: я хоте́л бы
meaning: would
themes:
  - verbs
  - politeness
formation:
  - wordType: would
    form: past + бы
    example: Я пошёл бы.
  - wordType: I'd like
    form: хоте́л бы, хоте́ла бы
    example: Я хоте́л бы ча́ю.
  - wordType: could you …?
    form: Не могли́ бы вы …?
    example: Не могли́ бы вы помо́чь?
  - wordType: place of бы
    form: after the verb or the first word
    example: Я бы пошёл.
detection:
  - - base: бы
    - pos:
        - verb
        - past
  - - pos:
        - verb
        - past
    - base: бы
---

**Бы** turns the past into "would". It has only this one form, for all times.

- Я **пошёл бы** с тобо́й. I would go with you.
- Она́ **помогла́ бы** нам. She would help us.

**Бы** stands after the verb or after the first word of the sentence: **Я бы пошёл.**

It makes wishes and requests polite:

- **Я хоте́л бы** ча́шку ча́я. (a woman: **хоте́ла бы**) I would like a cup of tea.
- **Не могли́ бы вы** мне помо́чь? Could you help me?
- **Я бы посове́товал** вам э́ту кни́гу. I would recommend this book to you.

**Мне хоте́лось бы** is even softer: **Мне хоте́лось бы отдохну́ть.** The present of this verb is **Мне хо́чется спать**: I feel like sleeping.
