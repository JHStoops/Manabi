---
key: es:grammar:aprender-a
level: A2
pattern: aprender a, empezar a, enseñar a
meaning: verbs with a before another verb
themes:
  - verbs
  - connecting
formation:
  - wordType: learning, teaching
    form: aprender a, enseñar a + infinitive
    example: Aprendo a traducir.
  - wordType: beginning
    form: empezar a, comenzar a, ponerse a
    example: Empezó a llover.
  - wordType: moving
    form: ir a, venir a, salir a, volver a
    example: Vine a verte.
  - wordType: helping, inviting
    form: ayudar a, invitar a
    example: Me ayudó a estudiar.
  - wordType: with de
    form: dejar de, terminar de, acabar de, tratar de
    example: Dejé de fumar.
  - wordType: with nothing
    form: querer, poder, saber, decidir, necesitar
    example: Sé nadar.
detection:
  - - base: aprender
      pos:
        - verb
    - surface: a
  - - base: enseñar
      pos:
        - verb
    - surface: a
  - - base: ayudar
      pos:
        - verb
    - surface: a
  - - base: invitar
      pos:
        - verb
    - surface: a
  - - base: comenzar
      pos:
        - verb
    - surface: a
  - - base: empezar
      pos:
        - verb
    - surface: a
related:
  - es:grammar:periphrasis-empezar-a
  - es:grammar:dejar-de
  - es:grammar:infinitive-after-verb
  - es:grammar:verbs-with-prepositions
---

English says "learn **to**", "want **to**", "stop …**ing**". Spanish always has an infinitive for the second verb, but the little word before it depends on the first verb.

**With a**: beginning, moving, learning, teaching, helping.

- Aprendí a leer a los cinco años. I learned to read at five.
- Mi abuela me enseñó a cocinar. My grandmother taught me to cook.
- ¿Me ayudas a traducir esto? Will you help me translate this?

**With de**: stopping and finishing: **dejar de, terminar de, acabar de**. And **tratar de**, "to try to".

**With nothing**: **querer, poder, saber, necesitar, preferir, deber**.

Compare **saber** and **aprender**: **Sé nadar**, but **Aprendo a nadar**.

The person that you teach, help or invite is **me, te, lo, le…**: **Le enseñé a leer**. English can drop "to" after "help"; Spanish cannot drop **a**.
