---
key: es:grammar:gerund-vs-participle
level: B2
pattern: sentado, parado, dormido
meaning: 'positions and states: participles where English has -ing'
themes:
  - verbs
  - adjectives
  - ser and estar
formation:
  - wordType: in a position
    form: estar + participle
    example: Está sentada.
  - wordType: getting into it
    form: gerund with se
    example: Se está sentando.
  - wordType: common ones
    form: sentado, acostado, tumbado, arrodillado, apoyado, colgado, parado, de pie
    example: un hombre apoyado
  - wordType: agrees
    form: -o, -a, -os, -as
    example: unas mujeres sentadas
  - wordType: -ing adjectives
    form: -ante, -ente, -dor; que + verb
    example: sonriente, sorprendente
  - wordType: 'feelings: -ed, -ing'
    form: aburrido, cansado, divertido
    example: ser / estar aburrido
detection:
  - - base: sentar
      pos:
        - verb
        - participle
  - - surface: sentado
  - - surface: sentada
  - - surface: acostado
  - - surface: arrodillado
  - - surface: apoyada
related:
  - es:grammar:gerund-errors
  - es:grammar:participle-adjective
  - es:grammar:ser-estar-advanced
---

You describe a painting: "a woman sitting at a window, a man leaning on the door". In Spanish nobody there is **doing** anything. They are in a **state**: use the participle.

- una mujer **sentada** a la ventana
- un hombre **apoyado** en la puerta
- dos niños **tumbados** en la hierba, two children lying on the grass
- un cuadro **colgado** en la pared, a picture hanging on the wall

The gerund would show the movement: **Se está sentando**, "She's in the middle of sitting down".

**Parado** is "standing" in Latin America: **Está parada en la esquina**. In Spain it is **de pie**, and **parado** means "not moving", or "out of work".

**English -ing adjectives** usually become **-ante, -ente, -dor**: **una cara sonriente**, a smiling face; **un final sorprendente**; **un niño encantador**.

And three words cover both ends: **Soy aburrido** (I bore people), **estoy aburrido** (I am bored). The same with **divertido** and **cansado**.
