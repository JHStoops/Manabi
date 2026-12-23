---
key: es:grammar:cause-effect
level: C1
pattern: de ahí, provocar, dar lugar a
meaning: writing about cause and effect
themes:
  - verbs
  - connecting
  - style
formation:
  - wordType: cause → effect
    form: provocar, causar, producir, originar
    example: La sequía provocó hambre.
  - wordType: lead to
    form: llevar a, dar lugar a, conducir a, traer consigo
    example: dio lugar a protestas
  - wordType: effect ← cause
    form: deberse a, proceder de, ser fruto de, resultar de
    example: Se debe al calor.
  - wordType: contribute; prevent
    form: contribuir a, favorecer, impedir, evitar
    example: contribuye a frenar
  - wordType: + person
    form: hacer que + subjunctive
    example: hizo que subiera el mar
  - wordType: noun
    form: la causa de, el motivo de, la consecuencia de
    example: a consecuencia de
detection:
  - - base: provocar
      pos:
        - verb
  - - base: deber
      pos:
        - verb
    - surface: a
  - - surface: dar
    - surface: lugar
    - surface: a
  - - surface: hizo
    - surface: que
  - - surface: consecuencia
    - surface: de
related:
  - es:grammar:de-ahi-que
  - es:grammar:debido-a
  - es:grammar:verbs-prepositions-b2
  - es:grammar:nominal-style
---

**The arrow may point either way.**

**From cause to effect**

- La lluvia **provocó** inundaciones. The rain caused floods.
- El calor **dio lugar a** incendios. The heat gave rise to fires.
- La sequía **trajo consigo** el hambre. Drought brought hunger with it.

**From effect to cause**

- Las inundaciones **se deben a** la lluvia. The floods are due to the rain.
- El desastre **es fruto de** la especulación.

**To make somebody or something do**: **hacer que** + subjunctive: **El deshielo hace que suba el nivel del mar**. The thaw makes the sea level rise. **Impedir que, evitar que** take it too: **Los árboles impiden que el suelo se pierda**.

**As a phrase**: **a consecuencia de, a raíz de** (following), **a causa de, con motivo de** (on the occasion of).

English "due to" gets a verb of its own in Spanish; mind the agreement: **Los daños se deben** al viento.
