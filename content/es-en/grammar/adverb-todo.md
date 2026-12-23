---
key: es:grammar:adverb-todo
level: A1
pattern: todo el día, todos los días
meaning: all, every
themes:
  - adjectives
  - time
formation:
  - wordType: the whole
    form: todo el, toda la + noun
    example: todo el día, toda la noche
  - wordType: every, all the
    form: todos los, todas las + noun
    example: todos los días, todas las calles
  - wordType: with my, this…
    form: todo + mi, este…
    example: toda mi familia
  - wordType: everything
    form: todo
    example: Todo está listo.
  - wordType: everybody
    form: todo el mundo, todos
    example: Todos están aquí.
detection:
  - - surface: todo
    - surface: el
    - pos:
        - noun
  - - surface: toda
    - surface: la
    - pos:
        - noun
  - - surface: todos
    - surface: los
    - pos:
        - noun
  - - surface: todas
    - surface: las
    - pos:
        - noun
related:
  - es:grammar:frequency
---

**Todo** agrees with its noun and keeps the article: **todo el día, toda la semana, todos los libros, todas las casas**. English drops "the"; Spanish does not.

One and several mean different things:

- Trabajo todo el día. I work all day.
- Trabajo todos los días. I work every day.
- Toda la ciudad está de fiesta. The whole city is celebrating.
- Todas las tiendas están cerradas. All the stores are closed.

So "every" with days and months is **todos los** or **todas las**: **todas las mañanas**, "every morning". You can also say **cada mañana**.

**Todo** can go before **mi, tu, este**: **toda mi familia**, "my whole family".

Alone, **todo** is "everything" and **todos** is "everybody": **Me gusta todo**, "I like everything"; **Todos trabajan**, "Everybody works". Notice the plural verb.
