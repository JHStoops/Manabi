---
key: es:grammar:aspect-choice
level: C1
pattern: estuvo lloviendo, llovía, ha estado
meaning: choosing among the past tenses
themes:
  - past
  - time
  - verbs
  - style
formation:
  - wordType: 'it was raining: background'
    form: llovía, estaba lloviendo
    example: Llovía cuando salí.
  - wordType: it rained for a time, and stopped
    form: estuvo lloviendo + time
    example: Estuvo lloviendo toda la noche.
  - wordType: 'it rained: one fact'
    form: llovió
    example: Ayer llovió.
  - wordType: 'it has been raining: traces now'
    form: ha llovido, ha estado lloviendo
    example: 'Ha llovido: está mojado.'
  - wordType: it had been raining
    form: había llovido, había estado lloviendo
    example: Había llovido.
  - wordType: polite, or a plan that failed
    form: quería, venía, iba a
    example: Quería pedirte algo.
detection:
  - - surface: estuvo
    - pos:
        - verb
        - gerund
  - - surface: estuve
    - pos:
        - verb
        - gerund
  - - surface: estaba
    - pos:
        - verb
        - gerund
  - - surface: ha
    - pos:
        - verb
        - participle
related:
  - es:grammar:narrative-tenses
  - es:grammar:preterite-vs-imperfect
  - es:grammar:past-progressive
---

The same rain, five cameras.

- **Llovía** / **Estaba lloviendo** cuando salí. The camera is inside the rain; we see no beginning and no end.
- **Llovió** ayer. The whole rain in one shot.
- **Estuvo lloviendo** toda la noche. We watch it for a while, and we know that it ended.
- **Ha llovido.** We look at the wet street.
- **Había llovido.** We look at a street that was wet then.

**The key pair is estaba / estuvo + gerund.** If you say **how long**, and the time is over, use **estuve**: **Estuve esperando dos horas**. Without a limit, **estaba**: **Estaba esperando el bus cuando la vi**.

**Meaning changes too.** **Quise abrir** (I tried and failed) / **quería abrir** (I wanted to). **No pude** (I tried) / **no podía** (I was not able).

**Imperfect for good manners:** **Quería pedirle un favor.**

In most of Latin America **llovió** also covers "it has rained" today.
