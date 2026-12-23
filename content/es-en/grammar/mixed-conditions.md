---
key: es:grammar:mixed-conditions
level: B2
pattern: si hubieras dormido, no estarías cansado
meaning: past causes, present results
themes:
  - conditions
  - conditional
  - time
formation:
  - wordType: past cause, present result
    form: si + hubiera + participle, conditional
    example: Si hubieras dormido, no estarías cansado.
  - wordType: lasting cause, past result
    form: si + -ra, habría + participle
    example: Si fuera rico, lo habría comprado.
  - wordType: past, past
    form: si hubiera…, habría…
    example: Si hubiera ido, la habría visto.
  - wordType: present, present
    form: si + -ra, conditional
    example: Si pudiera, iría.
  - wordType: words that help
    form: ahora, hoy, todavía
    example: ahora estarías bien
detection:
  - - surface: si
    - surface: hubiera
    - pos:
        - verb
        - participle
    - pos:
        - verb
        - conditional
  - - surface: si
    - surface: hubieras
    - pos:
        - verb
        - participle
  - - surface: si
    - surface: fuera
related:
  - es:grammar:si-past
  - es:grammar:si-imperfect-conditional
  - es:grammar:conditional-perfect
  - es:grammar:de-haber
---

In life, yesterday's mistake is today's problem. The two halves of an "if" sentence can live in different times.

**Then → now**

- Si **hubieras dormido** más, no **estarías** cansado. If you had slept more, you wouldn't be tired (now).
- Si no **hubiera nevado**, ya **estaríamos** en casa. If it hadn't snowed, we'd be at home by now.

**Always → then**

- Si no **fuera** tan tímido, le **habría hablado**. If I weren't so shy, I'd have talked to her.
- Si **supiera** nadar, no **habría tenido** miedo. If I knew how to swim, I wouldn't have been afraid.

You need no new forms. Ask of each half on its own: is it about **then**, or about **now**?

|      | if             | result        |
| ---- | -------------- | ------------- |
| now  | supiera        | sabría        |
| then | hubiera sabido | habría sabido |

Any line can go with any other.
