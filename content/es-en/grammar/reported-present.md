---
key: es:grammar:reported-present
level: A2
pattern: dice que, pregunta si
meaning: saying what someone says or asks
themes:
  - reported speech
  - connecting
formation:
  - wordType: a statement
    form: decir que + sentence
    example: Dice que está ocupado.
  - wordType: a yes or no question
    form: preguntar si + sentence
    example: Pregunta si vienes.
  - wordType: a question word
    form: preguntar + qué, dónde, cuándo
    example: Pregunta dónde estás.
  - wordType: what changes
    form: yo → él, ella; mi → su; aquí → allí
    example: “Estoy en mi casa.” Dice que está en su casa.
  - wordType: asking for something
    form: pedir + noun
    example: Pide más tiempo.
detection:
  - - base: decir
      pos:
        - verb
        - present
    - surface: que
  - - base: preguntar
      pos:
        - verb
        - present
    - surface: si
  - - base: preguntar
      pos:
        - verb
        - present
    - surface: qué
  - - base: preguntar
      pos:
        - verb
        - present
    - surface: dónde
  - - base: preguntar
      pos:
        - verb
        - present
    - surface: cuándo
related:
  - es:grammar:creer-que
  - es:grammar:que-clauses
  - es:grammar:future-vs-present
  - es:grammar:saber-que-past
---

To pass on what somebody says **now**, use **dice que**. The tense stays the same; only the persons change.

- "Estoy de acuerdo." → Marta dice que está de acuerdo. Marta says that she agrees.
- "No tengo tiempo." → Dice que no tiene tiempo. He says that he doesn't have time.

For a yes or no question, use **si**, never **que** alone:

- "¿Vienes a la reunión?" → Pregunta si vienes a la reunión. He's asking if you're coming to the meeting.

For the others, keep the question word and its accent:

- "¿Dónde es la conferencia?" → Pregunta dónde es la conferencia. She's asking where the talk is.

In conversation you will hear **que** before both: **Pregunta que dónde estás**.

Do not leave out **que** after **decir**. "She says she's sick" is **Dice que está enferma**.

If someone wants another person to do something ("he says to wait"), you need the subjunctive, which comes at B1.
