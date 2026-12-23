---
key: es:grammar:preterite-irregular-u
level: A2
pattern: tuve, estuve, pude, puse, supe
meaning: past verbs with u
themes:
  - past
  - verbs
formation:
  - wordType: tener
    form: tuv-
    example: tuve, tuviste, tuvo
  - wordType: estar
    form: estuv-
    example: estuve, estuviste, estuvo
  - wordType: poder
    form: pud-
    example: pude, pudiste, pudo
  - wordType: poner
    form: pus-
    example: puse, pusiste, puso
  - wordType: saber
    form: sup-
    example: supe, supiste, supo
  - wordType: endings
    form: -e, -iste, -o, -imos, -ieron
    example: tuvimos, tuvieron
detection:
  - - base: tener
      pos:
        - verb
        - preterite
  - - base: estar
      pos:
        - verb
        - preterite
  - - base: poder
      pos:
        - verb
        - preterite
  - - base: poner
      pos:
        - verb
        - preterite
  - - base: saber
      pos:
        - verb
        - preterite
related:
  - es:grammar:preterite-hacer
  - es:grammar:tener-que
---

These five common verbs change their stem in the past, and all five have a **u** in it. Then they share one set of endings, the same ones as **hice, hizo**, with no accents.

- Tuve un accidente. I had an accident.
- Estuvimos tres horas en el hospital. We were at the hospital for three hours.
- No pude dormir. I couldn't sleep.
- ¿Dónde pusiste el casco? Where did you put the helmet?

**Tuve que** and a verb is "I had to": **Tuvimos que esperar**, "We had to wait".

**Supe** often means "I found out": **Ayer supe la noticia**.

You now have two words for "was". **Estuve** is for where you were or how you felt during a time that is over. **Fue** says what something was like: **El viaje fue largo**.
