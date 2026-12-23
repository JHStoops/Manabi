---
key: es:grammar:tener-que-hay-que-deber
level: A2
pattern: tengo que, hay que, debo
meaning: three ways to say must
themes:
  - verbs
  - commands
formation:
  - wordType: somebody has to
    form: tener que + infinitive
    example: Tengo que terminar.
  - wordType: it has to be done
    form: hay que + infinitive
    example: Hay que terminar.
  - wordType: duty, advice
    form: deber + infinitive
    example: Debes descansar.
  - wordType: softer advice
    form: deberías + infinitive
    example: Deberías descansar.
  - wordType: must not
    form: no deber, no poder + infinitive
    example: No puedes entrar.
  - wordType: not necessary
    form: no tener que, no hace falta
    example: No tienes que venir.
detection:
  - - base: tener
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - infinitive
  - - surface: hay
    - surface: que
    - pos:
        - verb
        - infinitive
  - - base: deber
      pos:
        - verb
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:tener-que
  - es:grammar:hay-que
  - es:grammar:necesitar-deber
  - es:grammar:haber-que-tener-que-past
  - es:grammar:deber-de
---

All three are "must" or "have to", but they look at the duty from different sides.

- **Tener que**: a fact about one person. **Tengo que ir al banco**, "I have to go to the bank".
- **Hay que**: for everybody, nobody named. **Hay que apagar las luces**, "The lights have to be turned off".
- **Deber**: what is right. **Debemos ayudar a los clientes**, "We must help the customers".

**Deberías** is the kind way to give advice: **Deberías hablar con tu jefe**.

The negatives are the dangerous part:

- **No debes decirlo**: you mustn't say it.
- **No tienes que decirlo**: you don't have to say it, but you can.
- **No hay que decirlo**: usually "one shouldn't say it".

**No hace falta** is a friendly "there's no need": **No hace falta traer nada**.

Only **tener que** and **hay que** have **que**. Never say **deber que**.
