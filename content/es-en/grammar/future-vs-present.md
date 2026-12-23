---
key: es:grammar:future-vs-present
level: A2
pattern: promete que bajará los precios
meaning: saying what someone promises
themes:
  - future
  - reported speech
formation:
  - wordType: a promise
    form: prometer que + future
    example: Promete que volverá.
  - wordType: a plan
    form: decir que + va a / future
    example: Dice que va a ganar.
  - wordType: general facts
    form: present
    example: La ley protege a todos.
  - wordType: hopes
    form: esperar + infinitive
    example: Espera ganar.
  - wordType: said before
    form: dijo que + conditional
    example: Dijo que vendría.
detection:
  - - base: prometer
      pos:
        - verb
    - surface: que
  - - base: decir
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - future
related:
  - es:grammar:future
  - es:grammar:que-clauses
  - es:grammar:creer-que
  - es:grammar:conditional
  - es:grammar:reported-present
---

What a politician says today is a fact in the present; what they promise is in the future. **Que** joins the two.

- La presidenta promete que bajará los precios. The president promises that she will lower prices.
- Dicen que habrá elecciones en mayo. They say that there will be elections in May.
- El gobierno asegura que no subirá los impuestos. The government assures that it will not raise taxes.

You can also promise with an infinitive, as in English: **Prometo volver**, "I promise to come back".

If the promise was made in the past, "will" becomes "would": **Prometió que bajaría los precios**.

The present is for what is always true (**El presidente vive en este palacio**) and for a fixed date: **Mañana hay elecciones**.

**Seguro que** with the future is what you say when you are sure: **Seguro que ganará**, "He'll win for sure".
