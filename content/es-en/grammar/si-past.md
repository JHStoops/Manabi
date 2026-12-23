---
key: es:grammar:si-past
level: B2
pattern: si hubiera sabido, habría ido
meaning: what did not happen
themes:
  - conditions
  - past
  - conditional
  - subjunctive
formation:
  - wordType: if I had known
    form: si + hubiera / hubiese + participle
    example: si hubiera sabido
  - wordType: I would have gone
    form: habría + participle
    example: habría ido
  - wordType: the same, very common
    form: hubiera + participle in both
    example: hubiera ido
  - wordType: possible
    form: si + present, future
    example: Si sé algo, iré.
  - wordType: imaginary now
    form: si + past subjunctive, conditional
    example: Si supiera algo, iría.
  - wordType: never
    form: si habría
    example: —
detection:
  - - surface: si
    - surface: hubiera
    - pos:
        - verb
        - participle
  - - surface: si
    - surface: hubieras
    - pos:
        - verb
        - participle
  - - surface: si
    - surface: hubieran
    - pos:
        - verb
        - participle
  - - surface: habría
    - pos:
        - verb
        - participle
related:
  - es:grammar:si-imperfect-conditional
  - es:grammar:pluperfect-subjunctive
  - es:grammar:mixed-conditions
  - es:grammar:conditional-perfect
---

The third kind of "if" looks at the past and changes it in the mind.

- **Si hubiera sabido** que venías, **habría cocinado**. If I had known you were coming, I would have cooked.

The truth is the opposite: I did not know, and I did not cook.

**Two halves.** After **si**: **hubiera** + participle. In the result: **habría** + participle.

In the result many people say **hubiera** as well: **Si lo hubiera sabido, hubiera venido**. It is correct. But the other way round it never works: **si habría** is always wrong.

Now you have all three:

- Si **tengo** tiempo, **voy / iré**. (it may happen)
- Si **tuviera** tiempo, **iría**. (I haven't)
- Si **hubiera tenido** tiempo, **habría ido**. (I hadn't)

The order can change, with no comma: **Habría ido si hubiera tenido tiempo**.
