---
key: es:grammar:relative-subjunctive
level: B1
pattern: busco un piso que tenga balcón
meaning: something you have not found yet
themes:
  - subjunctive
  - connecting
formation:
  - wordType: one that exists
    form: que + indicative
    example: Tengo un piso que da al mar.
  - wordType: one you are looking for
    form: que + subjunctive
    example: Busco un piso que dé al mar.
  - wordType: a known person
    form: busco a + el/la + que + indicative
    example: Busco a la mujer que limpia.
  - wordType: any person of this kind
    form: busco a alguien que + subjunctive
    example: Busco a alguien que limpie.
  - wordType: is there one that…?
    form: ¿hay… que + subjunctive?
    example: ¿Hay algo que sirva?
detection:
  - - base: buscar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - base: necesitar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: alguien
    - surface: que
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:quien-que-relative
  - es:grammar:no-hay-nadie-que
  - es:grammar:donde-como-quieras
---

Compare two people with keys in their pockets, or without:

- Vivo en una casa que **tiene** jardín. I live in a house that has a garden.
- Busco una casa que **tenga** jardín. I'm looking for a house that has a garden.

The first house exists; you can describe it. The second is only an idea in your head. Perhaps it does not exist at all. So: indicative for what you know, subjunctive for what you only imagine.

It works for things and for people:

- Necesito a alguien que sepa coser. I need somebody who can sew.
- Queremos una estantería que no ocupe mucho espacio. We want a bookcase that doesn't take up much space.

The words before **que** help you: **el, la, este, mi** usually go with the indicative; **un, una, algo, alguien** after **busco, quiero, necesito** go with the subjunctive.

**Busco un libro que tiene fotos** is possible: you know exactly which book it is.
