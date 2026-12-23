---
key: ru:grammar:word-order-adverbs
level: A1
pattern: Я всегда́ за́втракаю
meaning: where words like "always" go
themes:
  - adverbs
  - time
formation:
  - wordType: how often
    form: всегда́, ча́сто, иногда́, никогда́
    example: Я ча́сто гуля́ю.
  - wordType: never
    form: никогда́ не
    example: Я никогда́ не за́втракаю.
  - wordType: order
    form: пото́м
    example: Пото́м я иду́ спать.
detection:
  - - base: никогда
    - base: не
    - pos:
        - verb
  - - base: часто
    - pos:
        - verb
  - - base: всегда
    - pos:
        - verb
---

Words like **всегда́** (always), **ча́сто** (often) and **иногда́** (sometimes) usually stand before the verb: **Я всегда́ за́втракаю до́ма.** **Иногда́** also likes the first place: **Иногда́ мы обе́даем в па́рке.**

**Никогда́** (never) needs a second **не** before the verb. Two negatives do not cancel out:

- Я никогда́ не у́жинаю. I never have dinner.

Russian has a verb for each meal: **за́втракать, обе́дать, у́жинать**. No "have" is needed.

Two verbs of the day add nothing to the rules but drop a piece: **встава́ть** (to get up) has no **-ва-** in the present: **я встаю́, ты встаёшь, он встаёт, они́ встаю́т**. **Спать** is like говори́ть, with an **л** in the first form: **я сплю, ты спишь, они́ спят**.
