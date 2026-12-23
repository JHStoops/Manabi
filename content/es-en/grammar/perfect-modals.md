---
key: es:grammar:perfect-modals
level: B2
pattern: podría haber llamado, tendría que haber ido
meaning: could have, should have
themes:
  - conditional
  - past
  - verbs
formation:
  - wordType: could have (but didn't)
    form: podría haber, pude haber + participle
    example: Podría haber llamado.
  - wordType: should have
    form: debería haber, tendría que haber + participle
    example: Debería haber llamado.
  - wordType: would have liked to
    form: me habría / hubiera gustado + infinitive
    example: Me habría gustado ir.
  - wordType: may have, might have
    form: puede haber + participle
    example: Puede haber salido.
  - wordType: there would have been no need
    form: no hacía falta que + past subjunctive
    example: No hacía falta que vinieras.
  - wordType: 'another way: past + infinitive'
    form: podía haber, debía haber
    example: Podías haberme avisado.
detection:
  - - base: poder
      pos:
        - verb
        - conditional
    - surface: haber
    - pos:
        - verb
        - participle
  - - base: deber
      pos:
        - verb
        - conditional
    - surface: haber
    - pos:
        - verb
        - participle
  - - base: tener
      pos:
        - verb
        - conditional
    - surface: que
    - surface: haber
    - pos:
        - verb
        - participle
related:
  - es:grammar:conditional-advice-more
  - es:grammar:haber-infinitive
  - es:grammar:deber-deber-de
  - es:grammar:conditional-perfect
---

Looking back, we often see what was possible, or right, and did not happen.

- **Podrías haber llamado.** You could have called. (and you did not)
- **Debería haber reservado una mesa.** I should have booked a table.
- **Tendríamos que haber pedido el flan.** We should have ordered the flan.

The pattern is easy: the conditional of **poder, deber, tener que**, then **haber**, then the participle.

English changes "have" and Spanish does not: **haber** stays as it is for everybody.

Pronouns go before the first verb, or join **haber**, never the participle: **Me podrías haber avisado = Podrías haberme avisado**.

In conversation you will also hear the imperfect: **Podías haberme avisado**, with a touch of reproach.

**Puede haber** + participle is different: it is a guess about what **perhaps** happened. **Puede haber perdido el bus**, "He may have missed the bus".
