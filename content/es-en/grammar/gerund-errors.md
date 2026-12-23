---
key: es:grammar:gerund-errors
level: B2
pattern: una caja que contiene
meaning: where English -ing is not a gerund
themes:
  - verbs
  - style
formation:
  - wordType: a box containing
    form: noun + que + verb
    example: una caja que contiene ropa
  - wordType: smoking is bad
    form: infinitive as a noun
    example: Fumar es malo.
  - wordType: after a preposition
    form: infinitive
    example: antes de salir
  - wordType: running water, boring book
    form: adjective
    example: agua corriente, un libro aburrido
  - wordType: sitting, lying, asleep
    form: participle
    example: sentado, dormido
  - wordType: …, dying later
    form: y + verb
    example: cayó y murió
  - wordType: 'OK: agua hirviendo, casa ardiendo'
    form: two fixed gerunds
    example: agua hirviendo
detection:
  - - pos:
        - noun
    - surface: que
    - pos:
        - verb
  - - surface: antes
    - surface: de
    - pos:
        - verb
        - infinitive
  - - surface: sin
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:gerund-uses
  - es:grammar:infinitive-noun
  - es:grammar:gerund-vs-participle
---

English uses -ing for almost everything. The Spanish gerund has only one job: it goes with a verb. Everywhere else, choose something different.

**To describe a noun: que + verb.**

- un archivo **que contiene** datos: a file containing data (never **conteniendo datos**)
- los empleados **que trabajan** desde casa: employees working from home

**As the subject or object of a sentence: infinitive.**

- **Descargar** música es fácil. Downloading music is easy.
- Odio **esperar**. I hate waiting.

**After a preposition: infinitive.** **sin guardar**, without saving; **después de editar**, after editing.

**For a later action: y.** **Se cayó y se rompió la pierna**, not **se cayó, rompiéndose la pierna**, if it happened afterwards.

**Adjectives.** "An interesting blog" is **interesante**, "running water" **agua corriente**.

Only two gerunds may describe a noun: **agua hirviendo**, "boiling water", and **una casa ardiendo**, "a burning house".
