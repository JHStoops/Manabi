---
key: es:grammar:narrative-tenses
level: B2
pattern: había, hubo, hubo de
meaning: tenses in historical writing
themes:
  - past
  - time
  - style
formation:
  - wordType: the background
    form: imperfect
    example: Llovía y hacía frío.
  - wordType: the next event
    form: preterite
    example: Se abrió la puerta.
  - wordType: what was earlier
    form: pluperfect
    example: Había dejado la carta.
  - wordType: what was still to come
    form: conditional; iba a + infinitive
    example: No volvería nunca.
  - wordType: for more life
    form: present
    example: De pronto entra el rey.
  - wordType: just before, just after
    form: en cuanto, apenas + preterite
    example: apenas salió
detection:
  - - pos:
        - verb
        - imperfect
  - - pos:
        - verb
        - preterite
  - - surface: había
    - pos:
        - verb
        - participle
  - - surface: apenas
    - pos:
        - verb
        - preterite
related:
  - es:grammar:narrative-present
  - es:grammar:participle-absolute
---

A story has a stage, a plot, a memory and a future. Each has its own tense.

**The stage: imperfect.** Era de noche. **Llovía**. Los guardias **dormían**.

**The plot: preterite.** Each verb moves the clock forward. **Se abrió** la puerta, **entró** un hombre y **apagó** la luz.

**The memory: pluperfect.** Nadie lo reconoció: **había cambiado** mucho.

**The future seen from then: conditional.** Aquella noche salió de la ciudad. No **volvería** hasta veinte años después. He would not return until twenty years later. Or **iba a**: **iba a gritar, pero no pudo**.

A test: can you ask "And then?" Preterite. "And meanwhile?" Imperfect. "And before?" Pluperfect.

One verb may do either job. **Mientras el rey hablaba, todos callaban** (a scene). **El rey habló y todos callaron** (two events).

For a moment of tension, a teller may jump to the **present**: **Y entonces se abre la puerta…** Do not mix: jump, stay a few sentences, and come back.
