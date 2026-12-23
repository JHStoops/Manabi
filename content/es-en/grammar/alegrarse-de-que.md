---
key: es:grammar:alegrarse-de-que
level: B1
pattern: me alegro de que te guste
meaning: glad that, sorry that
themes:
  - subjunctive
  - feelings
  - verbs
formation:
  - wordType: be glad that
    form: alegrarse de que + subjunctive
    example: Me alegro de que vengas.
  - wordType: be tired, sick of
    form: estar cansado, harto de que
    example: Estoy harto de que grites.
  - wordType: be proud, afraid of
    form: estar orgulloso de que, tener miedo de que
    example: orgulloso de que ganes
  - wordType: have finished, already happened
    form: que + haya + participle
    example: que hayas venido
  - wordType: in the past
    form: me alegré de que + past subjunctive
    example: Me alegré de que vinieras.
  - wordType: one person
    form: de + infinitive
    example: Me alegro de verte.
detection:
  - - base: alegrar
      pos:
        - verb
    - surface: de
    - surface: que
  - - surface: orgulloso
    - surface: de
    - surface: que
  - - surface: harto
    - surface: de
    - surface: que
  - - surface: hayas
    - pos:
        - verb
        - participle
related:
  - es:grammar:alegrarse-de
  - es:grammar:subjunctive-emotion
  - es:grammar:haber-infinitive
---

Some feelings come with **de**. Keep the **de** before **que**, and use the subjunctive after it.

- Me alegro de que te guste el ballet. I'm glad you like ballet.
- Está orgullosa de que su hijo toque el violín. She's proud that her son plays the violin.
- Estoy cansado de que siempre lleguen tarde. I'm tired of them always being late.

What if the thing has already happened? Then use **haya** + participle, the subjunctive of **ha** + participle:

- Me alegro de que **hayas venido**. I'm glad you came.
- Siento que no **hayan ganado**. I'm sorry they didn't win.

**Haya, hayas, haya, hayamos, hayan**: you know them already as the subjunctive of **haber**.

And when the feeling itself is in the past, use the past subjunctive: **Me alegré de que vinieras**.

You will hear **me alegro que** without **de**. In writing, keep it.

With one person, there is no **que**: **Me alegro de estar aquí**.
