---
key: es:grammar:que-clauses
level: A1
pattern: dice que, sé que
meaning: saying that, knowing that
themes:
  - connecting
  - reported speech
formation:
  - wordType: saying
    form: decir que + sentence
    example: Dice que está bien.
  - wordType: knowing
    form: saber que + sentence
    example: Sé que es tarde.
  - wordType: seeing, remembering
    form: ver, recordar que + sentence
    example: Veo que tienes prisa.
  - wordType: yes and no
    form: decir que sí, que no
    example: Ana dice que no.
detection:
  - - base: decir
      pos:
        - verb
    - surface: que
  - - base: saber
      pos:
        - verb
        - present
    - surface: que
  - - base: ver
      pos:
        - verb
    - surface: que
  - - base: recordar
      pos:
        - verb
    - surface: que
  - - base: explicar
      pos:
        - verb
    - surface: que
  - - base: olvidar
      pos:
        - verb
    - surface: que
related:
  - es:grammar:creer-que
  - es:grammar:si-present
---

To add a whole sentence after "say", "know", "see" or "remember", use **que**. English can leave "that" out: "I know he is here". Spanish always needs **que**: **Sé que está aquí**.

- Ana dice que está cansada. Ana says she is tired.
- Sabemos que es difícil. We know that it is difficult.
- Veo que tienes un carro nuevo. I see that you have a new car.
- Dicen que va a llover. They say it is going to rain.

When you repeat someone's words, change the person. Luis says **Tengo hambre**; you say **Luis dice que tiene hambre**.

For a short answer, use **que sí** and **que no**: **Mi padre dice que no**, "My father says no".

If you do not know which answer is true, use **si**, not **que**: **No sé si viene**, "I don't know if he is coming".

This **que** has no accent.
