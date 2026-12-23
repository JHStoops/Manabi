---
key: es:grammar:stem-i
level: A1
pattern: pido, pides, pide
meaning: verbs that change e to i
themes:
  - verbs
formation:
  - wordType: yo
    form: e → i
    example: pido, sirvo, me visto
  - wordType: tú
    form: e → i
    example: pides, sirves, te vistes
  - wordType: usted, él, ella
    form: e → i
    example: pide, sirve, se viste
  - wordType: nosotros
    form: no change
    example: pedimos, servimos, nos vestimos
  - wordType: ustedes, ellos, ellas
    form: e → i
    example: piden, sirven, se visten
detection:
  - - base: pedir
      pos:
        - verb
        - present
  - - base: servir
      pos:
        - verb
        - present
  - - base: vestir
      pos:
        - verb
        - present
related:
  - es:grammar:stem-ie
  - es:grammar:stem-ue
---

You know verbs that change **e** to **ie** (**quiero**) and **o** to **ue** (**puedo**). In a third group, **e** becomes **i**: **pedir**, **pido**. Only **-ir** verbs do this, and again **nosotros** does not change: **pedimos**.

The most useful ones are **pedir** (to ask for, to order), **servir** (to serve) and **vestirse** (to get dressed).

- Siempre pido la sopa. I always order the soup.
- El mesero sirve el vino. The waiter serves the wine.
- Me visto en cinco minutos. I get dressed in five minutes.

Do not mix up **pedir** and **preguntar**. With **pedir** you want to get something: **Pido agua**, "I ask for water". With **preguntar** you want an answer: **Pregunto la hora**, "I ask the time". And there is no word for "for" after **pedir**.
