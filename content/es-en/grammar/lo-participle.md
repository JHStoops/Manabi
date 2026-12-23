---
key: es:grammar:lo-participle
level: C1
pattern: lo ocurrido, los allí presentes
meaning: participles used as nouns
themes:
  - nouns
  - verbs
  - style
formation:
  - wordType: what happened, what was said
    form: lo + participle
    example: lo ocurrido, lo dicho
  - wordType: with more
    form: lo + participle + por, en
    example: lo escrito por ella
  - wordType: the injured, the accused
    form: el, la, los, las + participle
    example: los heridos
  - wordType: those present
    form: los allí + presentes, reunidos
    example: los allí reunidos
  - wordType: real nouns now
    form: el hecho, la herida, el resultado, la llegada
    example: un hecho
  - wordType: fixed
    form: dicho y hecho; lo dicho; lo prometido es deuda
    example: lo dicho
detection:
  - - surface: lo
    - pos:
        - verb
        - participle
  - - surface: los
    - pos:
        - verb
        - participle
  - - surface: lo
    - surface: ocurrido
  - - surface: lo
    - surface: dicho
related:
  - es:grammar:lo-adjective
  - es:grammar:lo-que-clauses
  - es:grammar:participle-absolute
  - es:grammar:nominal-style
---

**Lo que ocurrió** has five syllables; **lo ocurrido** says the same in less space.

**Lo + participle** (always masculine singular) is an event, a fact, a sum of things:

- **Lo ocurrido** en el laboratorio es un misterio. What happened in the lab is a mystery.
- No me arrepiento de **lo dicho**. I don't regret what I said.
- **Lo observado por** el equipo es sorprendente. What the team has observed is surprising.

**El, la, los, las + participle** is a person or a thing: **los heridos** (the injured), **la acusada**, **los recién llegados** (the newcomers), **lo desconocido** (the unknown) but **un desconocido** (a stranger).

**Allí** may slip in between: **los allí presentes**, "those present". This can only be done in formal style.

Three for the road:

- **Lo dicho**: mañana te llamo. As I said, I'll call you tomorrow.
- **Dicho y hecho.** No sooner said than done.
- **Lo prometido es deuda.** A promise is a promise.
