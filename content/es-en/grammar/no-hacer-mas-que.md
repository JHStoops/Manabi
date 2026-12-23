---
key: es:grammar:no-hacer-mas-que
level: C1
pattern: no hace más que llorar
meaning: doing nothing but
themes:
  - negation
  - verbs
  - style
formation:
  - wordType: does nothing but
    form: no hacer más que, sino + infinitive
    example: No hace más que llorar.
  - wordType: only
    form: no… más que + noun
    example: No tengo más que uno.
  - wordType: nobody but, nothing but
    form: nadie más que, nada más que, sino
    example: nadie más que tú
  - wordType: cannot but
    form: no poder (por) menos que / de + infinitive
    example: no pude menos que reír
  - wordType: not stop doing
    form: no parar de, no dejar de + infinitive
    example: No para de llorar.
  - wordType: 'more than: a number'
    form: no… más de + number
    example: no más de tres
detection:
  - - surface: más
    - surface: que
    - pos:
        - verb
        - infinitive
  - - surface: no
    - pos:
        - verb
    - surface: más
    - surface: que
related:
  - es:grammar:negative-words-advanced
  - es:grammar:sino-sino-que
  - es:grammar:mas-de-lo-que
---

**No… más que** looks like a comparison, but it means **only**.

- **No hace más que llorar.** She does nothing but cry.
- **No tengo más que un amigo.** I have only one friend.
- **No lo sabe nadie más que tú.** Nobody knows it but you.

Take care with numbers. Small words, big difference:

- **No tengo más que cien pesos.** I have only a hundred pesos. (exactly)
- **No tengo más de cien pesos.** I have no more than a hundred pesos. (a hundred at most)

**No hacer sino** is the literary sister: **No hizo sino complicar las cosas**, "He only made things more complicated".

**No poder menos que** (or **de**), "cannot help": **No pude menos que admirar su lealtad**. "I couldn't help admiring her loyalty."

**No parar de** and **no dejar de** tell of something that goes on and on: **No para de quejarse**. But **no dejes de** is advice: **No dejes de visitarla**, "Be sure to visit her".
