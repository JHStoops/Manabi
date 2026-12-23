---
key: es:grammar:imperfect-habit
level: A2
pattern: todos los días, antes
meaning: habits in the past
themes:
  - past
  - time
formation:
  - wordType: how often
    form: todos los días, cada verano, los lunes
    example: Cada verano íbamos al mar.
  - wordType: in general
    form: siempre, a veces, nunca, antes
    example: Antes vivíamos aquí.
  - wordType: once
    form: ayer, un día, el año pasado
    example: Un día fuimos al mar.
detection:
  - - surface: siempre
    - pos:
        - verb
        - imperfect
  - - surface: antes
    - pos:
        - verb
        - imperfect
  - - surface: cada
    - pos:
        - noun
    - pos:
        - verb
        - imperfect
related:
  - es:grammar:imperfect
  - es:grammar:past-time-words
  - es:grammar:frequency
---

Some time words usually bring the imperfect, because they say that you did something again and again: **todos los días, cada verano, los domingos, siempre, a veces, antes**.

- Cada verano pintábamos la casa. Every summer we used to paint the house.
- Los domingos comíamos en el comedor. On Sundays we ate in the dining room.
- Antes vivía en un apartamento. I used to live in an apartment.

Other words point to one moment or to one time that is over, and they usually bring the simple past: **ayer, un día, el verano pasado, una vez, dos veces**.

- El verano pasado pintamos la casa. Last summer we painted the house.

If you count the times or close the period, use the simple past: **Fui tres veces**; **Viví allí dos años**. The action is seen as a whole.

**Siempre** and **nunca** go with both. **Nunca comía carne** is a habit; **Nunca comí carne** looks back at your whole life.

English "would" in "we would eat there every day" is this imperfect.
