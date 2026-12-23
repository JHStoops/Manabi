---
key: es:grammar:past-time-words
level: A2
pattern: ayer, anoche, el lunes pasado
meaning: saying when it happened
themes:
  - past
  - time
formation:
  - wordType: one word
    form: ayer, anoche
    example: Anoche trabajé.
  - wordType: part of today
    form: esta mañana, esta tarde
    example: Esta mañana limpié.
  - wordType: last (el)
    form: el + noun + pasado
    example: el lunes pasado, el mes pasado
  - wordType: last (la)
    form: la + noun + pasada
    example: la semana pasada
detection:
  - - surface: ayer
  - - surface: anoche
  - - pos:
        - noun
    - surface: pasado
  - - pos:
        - noun
    - surface: pasada
related:
  - es:grammar:preterite-regular
  - es:grammar:on-days
---

These words tell you that the verb is in the past: **ayer** is "yesterday" and **anoche** is "last night", in one word.

For "last week" or "last Monday", put **pasado** after the noun, with **el** or **la** in front. It agrees with the noun: **el año pasado, la semana pasada**.

- Ayer almorzamos en un restaurante. Yesterday we had lunch at a restaurant.
- El lunes pasado trabajé en casa. Last Monday I worked at home.
- La semana pasada perdí mi peine. Last week I lost my comb.

As in English, there is no word for "on" or "in": **el lunes pasado**, never **en el lunes pasado**.

In Latin America the simple past also works for today, when the action is over: **Esta mañana me levanté tarde**, "I got up late this morning".

The time can go first or last: **Ayer cené con Luis** or **Cené con Luis ayer**.
