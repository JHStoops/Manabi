---
key: es:grammar:verbs-of-change-more
level: B1
pattern: llegar a ser, convertirse en
meaning: becoming, in the long run
themes:
  - verbs
  - style
formation:
  - wordType: turn into
    form: convertirse en + noun
    example: Se convirtió en un héroe.
  - wordType: become after years
    form: llegar a ser + noun, adjective
    example: Llegó a ser médica.
  - wordType: go and become, by choice
    form: hacerse + noun, adjective
    example: Se hizo budista.
  - wordType: suddenly, for a time
    form: ponerse + adjective
    example: Se puso triste.
  - wordType: a new character, or for long
    form: volverse + adjective
    example: Se volvió tímido.
  - wordType: left in a state
    form: quedarse + adjective
    example: Se quedó solo.
  - wordType: one verb does it
    form: enrojecer, envejecer, madurar, enriquecerse
    example: Ha envejecido.
detection:
  - - base: convertir
      pos:
        - verb
    - surface: en
  - - base: llegar
      pos:
        - verb
    - surface: a
    - surface: ser
  - - base: volver
      pos:
        - verb
    - pos:
        - adjective
  - - base: hacer
      pos:
        - verb
    - pos:
        - adjective
related:
  - es:grammar:verbs-of-change
---

There is no one word for "become". Spanish asks: how did it happen, and will it last?

- **Convertirse en**: one thing turns into another. **El patio se convirtió en una piscina.** It needs a noun, and **en**.
- **Llegar a ser**: a goal, after effort and time. **Llegó a ser directora.** She got to be director.
- **Hacerse**: profession, religion, ideas, money, age. **Se hizo abogado. Nos hacemos viejos.**
- **Volverse**: character, often for the worse. **Se volvió desconfiado.** **Volverse loco** is the classic.
- **Ponerse**: mood, health, color; it passes. **Se puso rojo.**
- **Quedarse**: what was left after a loss or a shock. **Se quedó viudo, sordo, sin trabajo, embarazada, sorprendido.**

Often one verb is more elegant: **envejecer**, to grow old; **engordar**, to get fat; **enfermar**, to fall ill; **mejorar**, to get better; **madurar**, to mature.
