---
key: es:grammar:preterite-y
level: A2
pattern: leyó, oyó, creyeron
meaning: past verbs with y
themes:
  - past
  - verbs
formation:
  - wordType: leer
    form: él leyó, ellos leyeron
    example: leí, leíste, leímos
  - wordType: oír
    form: él oyó, ellos oyeron
    example: oí, oíste, oímos
  - wordType: caer
    form: él cayó, ellos cayeron
    example: caí, caíste, caímos
  - wordType: construir
    form: él construyó, ellos construyeron
    example: construí, construiste
detection:
  - - base: leer
      pos:
        - verb
        - preterite
  - - base: oír
      pos:
        - verb
        - preterite
  - - base: creer
      pos:
        - verb
        - preterite
  - - base: caer
      pos:
        - verb
        - preterite
  - - base: construir
      pos:
        - verb
        - preterite
  - - base: destruir
      pos:
        - verb
        - preterite
related:
  - es:grammar:preterite-irregular-i
  - es:grammar:uir-verbs
---

When you hear a vowel right before the ending **-er** or **-ir**, as in **le-er**, the endings **-ió** and **-ieron** become **-yó** and **-yeron**. Spanish does not like an **i** between two vowels.

- Ana leyó el titular. Ana read the headline.
- Los vecinos oyeron la bomba. The neighbors heard the bomb.
- Se cayó un árbol. A tree fell down.
- El incendio destruyó tres casas. The fire destroyed three houses.

It happens only with **él, ella, usted** and **ellos, ellas, ustedes**. The other persons keep the **i**: **leí, oíste, caímos**. In **leer, oír, creer** and **caer** that **i** has an accent.

**Traer** is not in this group: you know **trajo** and **trajeron**.
