---
key: es:grammar:relative-que-review
level: A2
pattern: la torre que construyeron
meaning: the building that they built
themes:
  - connecting
  - pronouns
formation:
  - wordType: who, which, that
    form: noun + que + verb
    example: la mariposa que vimos
  - wordType: the one that
    form: el que, la que, los que, las que
    example: la que más me gusta
  - wordType: with a small word
    form: en, con, de + el que / la que
    example: el árbol en el que vive
  - wordType: a person
    form: con, a, de + quien
    example: la mujer con quien hablé
detection:
  - - pos:
        - noun
    - surface: que
    - pos:
        - verb
  - - surface: el
    - surface: que
  - - surface: la
    - surface: que
  - - surface: los
    - surface: que
  - - surface: las
    - surface: que
related:
  - es:grammar:quien-que-relative
  - es:grammar:relative-que-prep
  - es:grammar:lo-que
  - es:grammar:donde-relative
---

You have met all the pieces; here is the whole picture.

**Que** joins two sentences: **Vi un insecto. El insecto era enorme** becomes **El insecto que vi era enorme**. English can leave out "that". Spanish never leaves out **que**.

- La mariposa que vimos era azul. The butterfly (that) we saw was blue.
- Los animales que viven aquí son salvajes. The animals that live here are wild.

If the noun is clear, drop it and keep the article: **El que más me gusta es el puma**, "The one I like best is the puma".

A small word goes **before** the article, never at the end: **el árbol en el que vive el mono**, "the tree the monkey lives in". For people, **con quien** and **con la que** are both fine.

For a whole idea, use **lo que**: **No entiendo lo que dices**. For a place, **donde** is simpler: **el bosque donde vive**.
