---
key: es:grammar:sequence-of-tenses
level: B2
pattern: le pedí que viniera
meaning: which subjunctive goes with which verb
themes:
  - subjunctive
  - time
  - past
formation:
  - wordType: now, future → later
    form: present, future, he +
    example: quiero, querré, he pedido que venga
  - wordType: now → already done
    form: present +
    example: me alegra que haya venido
  - wordType: past → at that time or later
    form: preterite, imperfect +
    example: pedí, quería que viniera
  - wordType: past → earlier still
    form: preterite, imperfect +
    example: me alegró que hubiera venido
  - wordType: would → later
    form: conditional +
    example: me gustaría que viniera
  - wordType: past fact, still true now
    form: past + present subjunctive
    example: Me pidió que lo llame mañana.
detection:
  - - surface: pedí
    - surface: que
    - pos:
        - verb
        - imperfect-subjunctive
  - - surface: quería
    - surface: que
    - pos:
        - verb
        - imperfect-subjunctive
  - - surface: gustaría
    - surface: que
    - pos:
        - verb
        - imperfect-subjunctive
related:
  - es:grammar:queria-que
  - es:grammar:perfect-subjunctive
  - es:grammar:pluperfect-subjunctive
  - es:grammar:b1-moods-review
---

Which of the four subjunctives? Look at two things: **where the main verb stands**, and **which action comes first**.

| main verb                     | same time or later | earlier                |
| ----------------------------- | ------------------ | ---------------------- |
| **Espera, ha pedido, pedirá** | que **venga**      | que **haya venido**    |
| **Esperaba, pidió, querría**  | que **viniera**    | que **hubiera venido** |

- La empresa **exige** que **tengas** el bachillerato.
- La empresa **exigía** que **tuvieras** el bachillerato.
- Me **alegra** que te **hayan ascendido**. I'm glad they've promoted you.
- Me **alegró** que te **hubieran ascendido**. I was glad they had promoted you.

The conditional goes with the past row: **Preferiría que me pagaran más**.

One exception you will hear every day, above all in Latin America. If the action is **still to come**, a past verb may take the present: **Me pidió que lo llame mañana**. It is accepted there; in Spain they say **que lo llamara**.
