---
key: es:grammar:tener-que
level: A1
pattern: tengo que cocinar
meaning: having to do something
themes:
  - verbs
formation:
  - wordType: yo
    form: tengo que + infinitive
    example: Tengo que salir.
  - wordType: tú
    form: tienes que + infinitive
    example: Tienes que comer.
  - wordType: usted, él, ella
    form: tiene que + infinitive
    example: Tiene que trabajar.
  - wordType: nosotros
    form: tenemos que + infinitive
    example: Tenemos que esperar.
  - wordType: ustedes, ellos, ellas
    form: tienen que + infinitive
    example: Tienen que estudiar.
detection:
  - - base: tener
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:hay-que
  - es:grammar:tener-present
  - es:grammar:infinitive-after-verb
---

**Tener que** and the dictionary form of a verb means "to have to": **Tengo que cocinar**, "I have to cook". **Tener** changes for the person; the second verb does not.

- Tengo que comprar leche. I have to buy milk.
- ¿A qué hora tienes que salir? What time do you have to leave?
- Luis tiene que trabajar el sábado. Luis has to work on Saturday.

Compare it with **hay que**. **Tengo que** says who has to do it. **Hay que** is for everybody: **Hay que comer bien**, "People should eat well".

**No tengo que** means "I don't have to", as in English: **Hoy no tengo que cocinar**, "I don't have to cook today".

The small words **me, te, se** go at the end or at the start: **Tengo que levantarme** or **Me tengo que levantar**.
