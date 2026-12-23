---
key: es:grammar:pluperfect-subjunctive
level: B2
pattern: hubiera sabido
meaning: if only I had known
themes:
  - subjunctive
  - past
  - feelings
formation:
  - wordType: yo, él, ella, usted
    form: hubiera / hubiese + participle
    example: hubiera sabido
  - wordType: tú
    form: hubieras / hubieses + participle
    example: hubieras sabido
  - wordType: nosotros
    form: hubiéramos / hubiésemos + participle
    example: hubiéramos sabido
  - wordType: ellos, ustedes
    form: hubieran / hubiesen + participle
    example: hubieran sabido
  - wordType: if only I had
    form: ojalá + hubiera
    example: Ojalá hubiera ido.
  - wordType: as if it had
    form: como si + hubiera
    example: como si hubiera visto
detection:
  - - surface: hubiera
    - pos:
        - verb
        - participle
  - - surface: hubieras
    - pos:
        - verb
        - participle
  - - surface: hubieran
    - pos:
        - verb
        - participle
  - - surface: hubiera
    - surface: sido
  - - surface: hubiéramos
    - pos:
        - verb
        - participle
related:
  - es:grammar:imperfect-subjunctive
  - es:grammar:si-past
  - es:grammar:ojala-past
  - es:grammar:ojala-hubiera
---

This is the form for a past that you **cannot change**.

- **Ojalá lo hubiera sabido.** If only I had known.
- **Ojalá no hubiéramos discutido.** I wish we hadn't argued.

Take the past subjunctive of **haber** (**hubiera, hubieras, hubiera, hubiéramos, hubieran**) and add the participle. **Hubiese** means the same.

Three steps with **ojalá**:

- Ojalá **venga**. I hope he comes. (it may happen)
- Ojalá **viniera**. If only he would come. (it's unlikely)
- Ojalá **hubiera venido**. If only he had come. (too late)

It also follows any opener in the past, when the second action was earlier still:

- Me molestó que no me **hubieran avisado**. It annoyed me that they hadn't told me.
- Me miró **como si hubiera visto** un fantasma. He looked at me as if he had seen a dead man.
