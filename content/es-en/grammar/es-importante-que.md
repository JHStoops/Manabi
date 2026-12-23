---
key: es:grammar:es-importante-que
level: B1
pattern: es importante que, es mejor que
meaning: it is important, better, a pity that
themes:
  - subjunctive
  - adjectives
formation:
  - wordType: for someone
    form: es + adjective + que + subjunctive
    example: Es importante que duermas.
  - wordType: in general
    form: es + adjective + infinitive
    example: Es importante dormir.
  - wordType: good, bad, better
    form: es bueno, malo, mejor que
    example: Es mejor que esperes.
  - wordType: normal, strange, logical
    form: es normal, raro, lógico que
    example: Es normal que llore.
  - wordType: but facts keep the indicative
    form: es verdad, está claro, es cierto que
    example: Está claro que mientes.
detection:
  - - surface: importante
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: mejor
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: necesario
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: normal
    - surface: que
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:cierto-que
  - es:grammar:recomendar-que
  - es:grammar:subjunctive-doubt
---

**Es** + adjective + **que** gives your opinion about something, and an opinion takes the subjunctive.

- Es importante que hagas ejercicio. It's important that you exercise.
- Es mejor que no lo sepa. It's better that she doesn't know.
- Es normal que estés cansado. It's normal that you're tired.

If you speak about everybody, you do not need **que**: **Es importante hacer ejercicio**.

English often says "for": "It's important **for you to rest**". In Spanish it is **que**: **Es importante que descanses**.

One small group works the other way. Adjectives that say that something is **true** take the indicative:

- Es verdad que está cansado.
- Es evidente que miente.
- Está claro que me quiere.

With **no**, they join the others: **No está claro que me quiera**.

**Qué** + adjective works too: **¡Qué bueno que vengas!**
