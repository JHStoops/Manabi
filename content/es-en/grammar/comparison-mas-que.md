---
key: es:grammar:comparison-mas-que
level: A1
pattern: más alto que
meaning: more and less than
themes:
  - comparison
formation:
  - wordType: more
    form: más + adjective + que
    example: Ana es más alta que Luis.
  - wordType: less
    form: menos + adjective + que
    example: Es menos serio que tú.
  - wordType: things
    form: más, menos + noun + que
    example: Tengo más libros que ella.
  - wordType: actions
    form: verb + más, menos + que
    example: Trabaja más que yo.
detection:
  - - surface: más
    - pos:
        - adjective
    - surface: que
  - - surface: menos
    - pos:
        - adjective
    - surface: que
  - - surface: más
    - surface: que
  - - surface: menos
    - surface: que
related:
  - es:grammar:adjective-agreement
---

English has two ways to compare: "taller" and "more serious". Spanish has only one: **más** before the adjective and **que** after it.

- Ana es más alta que Luis. Ana is taller than Luis.
- Soy menos tímido que mi hermano. I am less shy than my brother.
- Este libro es más interesante que ese. This book is more interesting than that one.

"Than" is always **que** here, never **de**. The adjective agrees with the first person or thing: **Ana es más alta**, **Luis es más alto**.

You can also compare things and actions: **Tengo más primos que tú**, "I have more cousins than you"; **Mi jefa trabaja más que yo**, "My boss works more than I do". After **que**, use **yo** and **tú**, not **mí** and **ti**.

Before a number, "than" is **de**: **más de veinte personas**, "more than twenty people".
