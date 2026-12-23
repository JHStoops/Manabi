---
key: es:grammar:es-verdad-vs-es-posible
level: B1
pattern: es verdad que, es posible que
meaning: true or only possible
themes:
  - subjunctive
  - connecting
formation:
  - wordType: true, sure, clear, proven
    form: es verdad, seguro, evidente, está demostrado que + indicative
    example: Es verdad que existe.
  - wordType: possible, probable, impossible
    form: es posible, probable, imposible, difícil que + subjunctive
    example: Es posible que exista.
  - wordType: good, strange, sad, necessary
    form: es bueno, raro, triste, necesario que + subjunctive
    example: Es raro que rece.
  - wordType: not true
    form: no es verdad que + subjunctive
    example: No es verdad que exista.
  - wordType: earlier
    form: es posible que + haya + participle
    example: Es posible que haya venido.
  - wordType: what if it was
    form: era posible que + past subjunctive
    example: Era posible que viniera.
detection:
  - - surface: verdad
    - surface: que
    - pos:
        - verb
  - - surface: posible
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: imposible
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: evidente
    - surface: que
    - pos:
        - verb
related:
  - es:grammar:es-importante-que
  - es:grammar:subjunctive-doubt
  - es:grammar:cierto-que
---

Put every **es… que** in one of two boxes.

**Box 1: "it is so". Indicative.** es verdad, es cierto, es seguro, es evidente, es obvio, está claro, está demostrado.

- Es verdad que muchos jóvenes no **van** a misa. It's true that many young people don't go to mass.

**Box 2: everything else. Subjunctive.** es posible, probable, imposible, difícil, bueno, malo, raro, normal, triste, importante, necesario, una pena.

- Es posible que el sacerdote **sepa** la respuesta. The priest may know the answer.
- Es difícil que **vuelva**. It's unlikely that he'll come back.

Put **no** in front of box 1, and it moves to box 2: **No es verdad que recen todos los días**.

If the thing has perhaps **already happened**, use **haya** + participle:

- Es probable que **hayan salido**. They have probably gone out.

Notice **es difícil que**: "it is unlikely", not only "difficult".
