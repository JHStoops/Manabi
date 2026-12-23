---
key: es:grammar:sin-que
level: B1
pattern: sin que nadie lo vea
meaning: without someone doing something
themes:
  - subjunctive
  - connecting
  - negation
formation:
  - wordType: one person
    form: sin + infinitive
    example: Salió sin comer.
  - wordType: two people
    form: sin que + subjunctive
    example: Sale sin que lo vean.
  - wordType: with nobody, nothing
    form: sin que nadie, sin que nada
    example: sin que nadie lo sepa
  - wordType: unless
    form: a menos que + subjunctive
    example: a menos que llueva
  - wordType: provided that
    form: con tal de que + subjunctive
    example: con tal de que comas
detection:
  - - surface: sin
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: menos
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: tal
    - surface: de
    - surface: que
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:sin-infinitive
  - es:grammar:para-que
  - es:grammar:infinitive-or-que
---

**Sin que** works exactly like **para que**: one person, infinitive; two people, **que** and the subjunctive.

- Se va sin decir nada. She leaves without saying anything.
- Se va sin que nadie diga nada. She leaves without anybody saying anything.

The second half is something that does **not** happen, so it can never be a fact. The subjunctive is always right.

Notice **nadie** and **nada**: **sin** is already negative, so no other **no** is needed.

Two more expressions follow the same rule:

- **a menos que**, unless: No voy a menos que vengas tú. I'm not going unless you come.
- **con tal de que**, as long as: Come lo que quieras, con tal de que comas algo. Eat what you like, as long as you eat something.

At this level, try to use **sin que** yourself and to understand the other two.
