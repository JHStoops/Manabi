---
key: es:grammar:future-perfect
level: B1
pattern: habrán terminado
meaning: what will have happened
themes:
  - future
  - time
  - verbs
formation:
  - wordType: I will have
    form: yo
    example: habré terminado
  - wordType: you (one friend)
    form: tú
    example: habrás terminado
  - wordType: he, she, you (polite)
    form: él, ella, usted
    example: habrá terminado
  - wordType: we
    form: nosotros
    example: habremos terminado
  - wordType: they, you (several)
    form: ellos, ustedes
    example: habrán terminado
  - wordType: he must have finished
    form: the same form
    example: Ya habrá terminado.
detection:
  - - base: haber
      pos:
        - verb
        - future
    - pos:
        - verb
        - participle
  - - surface: habrá
    - pos:
        - verb
        - participle
  - - surface: habré
    - pos:
        - verb
        - participle
  - - surface: habrán
    - pos:
        - verb
        - participle
related:
  - es:grammar:future-probability
  - es:grammar:present-perfect
---

Stand in the future and look back. What **will have** happened by then?

- En 2050, el hielo **habrá desaparecido**. In 2050 the ice will have disappeared.
- Para el viernes **habré terminado**. By Friday I'll have finished.

It is the future of **haber** (**habré, habrás, habrá, habremos, habrán**) and the participle, which never changes.

The time often comes with **para**, "by", or **dentro de**, "in", or **cuando** + subjunctive:

- Cuando llegues, ya **habremos cenado**. When you arrive, we'll already have had dinner.

There is a second use, as with the simple future: a **guess**. But now about something finished.

- ¿Dónde está Ana? —**Habrá salido**. She must have gone out.
- ¿Quién **habrá llamado**? I wonder who called.

So: **estará** en casa, "she's probably at home"; **habrá ido** a casa, "she's probably gone home".
