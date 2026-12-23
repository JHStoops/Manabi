---
key: es:grammar:gran-grande
level: B1
pattern: un gran hombre, un hombre grande
meaning: where adjectives go, and what changes
themes:
  - adjectives
  - style
formation:
  - wordType: 'which one: after'
    form: noun + adjective
    example: una estructura metálica
  - wordType: 'how I see it, already known: before'
    form: adjective + noun
    example: la blanca nieve
  - wordType: short forms before the noun
    form: gran, buen, mal, primer, tercer, algún, ningún, san
    example: un buen retrato
  - wordType: before or after, new meaning
    form: cierto, varios, diferentes, propio, simple, puro, raro
    example: cierta persona
  - wordType: two adjectives
    form: y between them; or one before
    example: una casa grande y vieja
  - wordType: never before
    form: nationality, color, shape, technical
    example: arte medieval
detection:
  - - surface: gran
    - pos:
        - noun
  - - surface: cierto
    - pos:
        - noun
  - - surface: cierta
    - pos:
        - noun
  - - surface: propio
    - pos:
        - noun
  - - surface: propia
    - pos:
        - noun
related:
  - es:grammar:adjective-position-change
  - es:grammar:adjective-position
  - es:grammar:lo-mas-adjective
---

In A2 you saw **un viejo amigo** and **un amigo viejo**. The idea behind it is simple: **after** the noun, an adjective separates one thing from others; **before** it, it adds your feeling, or something everybody knows.

- Me gustan los cuadros **pequeños**. (not the big ones)
- Mira este **pequeño** cuadro. (it is small and dear to me)

More pairs with two meanings:

- **cierta** persona, a certain person / una prueba **cierta**, a sure proof
- mi **propia** casa, my own house / un estilo **propio**, a style all his own
- **varias** ideas, several ideas / ideas **varias**, various ideas
- un **simple** dibujo, just a drawing / un dibujo **simple**, a simple drawing
- **pura** verdad, nothing but the truth / agua **pura**, pure water

Some lose their ending before a masculine singular noun: **buen, mal, primer, tercer**; **grande** before any singular noun: **gran**.

Colors, shapes and nationalities stay after: **una mesa redonda**.
