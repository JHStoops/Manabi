---
key: es:grammar:time-spans
level: C1
pattern: al cabo de, a los tres días, de aquí a
meaning: measuring time
themes:
  - time
  - connecting
  - style
formation:
  - wordType: after (a time)
    form: al cabo de, a los + time
    example: al cabo de un año
  - wordType: within, in
    form: en, dentro de, en un plazo de
    example: dentro de dos días
  - wordType: from now to
    form: de aquí a, de hoy en adelante
    example: de aquí a junio
  - wordType: from … on
    form: a partir de, desde
    example: a partir de mañana
  - wordType: for, over
    form: por, durante, a lo largo de
    example: durante años
  - wordType: the day before, after
    form: la víspera, al día siguiente, el día anterior
    example: la víspera
  - wordType: every other
    form: cada dos días, un día sí y otro no
    example: cada dos días
detection:
  - - surface: al
    - surface: cabo
    - surface: de
  - - surface: a
    - surface: partir
    - surface: de
  - - surface: de
    - surface: aquí
    - surface: a
  - - surface: dentro
    - surface: de
related:
  - es:grammar:hace-que-present
  - es:grammar:antes-ahora
  - es:grammar:aspect-choice
---

"In three days" may be measured from now, from then, or as a length. Spanish has a phrase for each.

**From now:** **dentro de** tres días. I'm leaving in three days: **Me voy dentro de tres días**.

**From then, in a story:** **a los** tres días, **al cabo de** tres días. **Llegó en mayo y a los tres días encontró trabajo.** Three days later he found work.

**Length:** **en** tres días. **Cruzaron el desierto en tres días.** They crossed it in three days.

**A line into the future:** **de aquí a** junio, between now and June. **De hoy en adelante**, from today on. **A partir del lunes**, as from Monday.

**The day before, the day after**, seen from the past: **la víspera, el día anterior; al día siguiente**. (For now: **ayer, mañana**.)

**How often:** **cada dos días**, every other day, or **un día sí y otro no**.

**Age**: **a los veinte años**, at the age of twenty: the same **a los**.
