---
key: es:grammar:concession-si-bien
level: B2
pattern: si bien, pese a
meaning: although, in formal style
themes:
  - connecting
  - subjunctive
  - style
formation:
  - wordType: although (formal), a fact
    form: si bien + indicative
    example: si bien es cierto que
  - wordType: no matter how much
    form: por mucho que, por más que + subjunctive
    example: por mucho que grites
  - wordType: however + adjective
    form: por (muy) + adjective + que + subjunctive
    example: por muy rico que sea
  - wordType: even if it means
    form: aun a riesgo de, aun + gerund
    example: aun sabiendo la verdad
  - wordType: whatever, wherever
    form: subjunctive + relative + subjunctive
    example: pase lo que pase
  - wordType: and yet
    form: y eso que, y sin embargo + indicative
    example: y eso que estudió
detection:
  - - surface: si
    - surface: bien
    - pos:
        - verb
  - - surface: por
    - surface: mucho
    - surface: que
  - - surface: por
    - surface: más
    - surface: que
  - - surface: por
    - surface: muy
    - pos:
        - adjective
    - surface: que
  - - surface: eso
    - surface: que
related:
  - es:grammar:connectors-concession
  - es:grammar:connectors-contrast
---

**Aunque** does everything. These say it with more colour.

**Si bien** (written, for facts; indicative): **Si bien la reforma es necesaria, llega tarde.** Although the reform is necessary, it comes late.

**Por mucho que, por más que**, "no matter how much, however hard". For the future or in general, subjunctive:

- **Por mucho que protesten**, no cambiará nada. However much they protest, nothing will change.
- **Por muy poderoso que sea**, tendrá que contestar. However powerful he is, he'll have to answer.

With a noun, **mucho** agrees: **por muchas promesas que hagan**.

If you tell a fact that happened, indicative: **Por más que insistió, no la recibieron**.

**The double subjunctive**: **pase lo que pase**, whatever happens; **digan lo que digan**, whatever they say; **sea quien sea**, whoever it is; **vayas donde vayas**, wherever you go.

**Y eso que** adds a surprise at the end: **Perdió, y eso que tenía más dinero**, "He lost, even though he had more money".
