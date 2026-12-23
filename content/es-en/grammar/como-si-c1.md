---
key: es:grammar:como-si-c1
level: C1
pattern: como si nada, hacer como que
meaning: acting as if
themes:
  - comparison
  - subjunctive
  - style
  - verbs
formation:
  - wordType: as if nothing
    form: como si nada, como si tal cosa
    example: Siguió como si nada.
  - wordType: pretend
    form: hacer como que, como si; hacerse el, la + adjective
    example: Hizo como que dormía.
  - wordType: hacer como que + indicative; como si + -ra
    form: two moods
    example: como si durmiera
  - wordType: as if to say
    form: como diciendo, como para + infinitive
    example: como diciendo «¿y qué?»
  - wordType: enough to; such that
    form: como para + infinitive
    example: Es como para llorar.
  - wordType: so what!
    form: como si + present
    example: ¡Como si llueve!
detection:
  - - surface: como
    - surface: si
    - surface: nada
  - - surface: como
    - surface: que
    - pos:
        - verb
  - - surface: como
    - surface: para
    - pos:
        - verb
        - infinitive
  - - surface: como
    - surface: si
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:como-si
  - es:grammar:independent-subjunctive
  - es:grammar:a-medida-que
---

You know **como si** + -ra: **Me miró como si viera un monstruo**. Its family is larger.

**Como si nada, como si tal cosa**: as if nothing had happened. **Oyó el grito y siguió leyendo como si nada.** He heard the scream and went on reading as if nothing had happened.

**Hacer como que** + indicative, "to pretend": **Hizo como que no me veía**. She pretended not to see me. The same idea with **hacer como si** takes the -ra form: **Hizo como si no me viera**.

**Hacerse el tonto, la dormida, el sordo**: to play the fool, to pretend to be asleep, deaf.

**Como para** + infinitive: enough to. **Es como para volverse loco.** It's enough to drive you mad. **No es como para enojarse**, "It's nothing to get angry about".

**Como diciendo**: **Levantó los hombros, como diciendo «no sé»**.

**In a quarrel, como si + present: ¡Como si te vas a la luna!** "You can go to the moon, for all I care!"
