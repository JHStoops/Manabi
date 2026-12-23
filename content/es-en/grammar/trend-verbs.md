---
key: es:grammar:trend-verbs
level: C1
pattern: ir en aumento, tender a
meaning: describing change over time
themes:
  - verbs
  - time
  - numbers
  - style
formation:
  - wordType: be on the rise, go down
    form: ir en aumento, ir a la baja, ir a más, a menos
    example: va en aumento
  - wordType: tend to
    form: tender a, soler + infinitive
    example: tiende a bajar
  - wordType: double, triple, halve
    form: duplicarse, triplicarse, reducirse a la mitad
    example: se duplicó
  - wordType: shoot up, plunge
    form: dispararse, desplomarse, caer en picado
    example: Se dispararon los precios.
  - wordType: stay level
    form: mantenerse, estancarse, seguir + adjective
    example: se mantiene estable
  - wordType: by how much
    form: subir un, en un, del… al…
    example: subió un tres por ciento
  - wordType: so far, since
    form: en lo que va de año, desde hace
    example: en lo que va de año
detection:
  - - surface: en
    - surface: aumento
  - - base: tender
      pos:
        - verb
    - surface: a
  - - base: duplicar
      pos:
        - verb
  - - surface: va
    - surface: de
    - surface: año
related:
  - es:grammar:comparisons-c1
  - es:grammar:numbers-style
  - es:grammar:cause-effect
---

Every graph is a small story.

**Up:** **aumenta, crece, sube, va en aumento, va a más, se dispara** (it shoots up)
**Down:** **disminuye, baja, desciende, va a la baja, va a menos, se desploma** (it plunges)
**Level:** **se mantiene, sigue igual, se estanca** (it stagnates)

**How much?** **Subió un 5 %** or **subió en un 5 %**; **del 10 al 15 %**. **Se duplicó**, it doubled. **Se redujo a la mitad**, it fell by half (literally "to the half").

**How fast?** **poco a poco, de forma gradual, de golpe, a pasos agigantados** (by leaps and bounds).

**Tender a** + infinitive: a direction. **La natalidad tiende a bajar.** The birth rate tends to fall. **Soler** is a habit.

**In lo que va de** año, "so far this year". **De un tiempo a esta parte**, "for some time now".

**Verbs with se** need no cause: **Los precios se dispararon**. With a cause: **La guerra disparó los precios**.
