---
key: es:grammar:location-verbs
level: C1
pattern: da al mar, queda a dos cuadras
meaning: saying how a place lies
themes:
  - place
  - verbs
  - ser and estar
formation:
  - wordType: look onto
    form: dar a
    example: La ventana da al patio.
  - wordType: 'be: location'
    form: quedar, estar, hallarse, encontrarse, ubicarse
    example: Queda lejos.
  - wordType: distance
    form: a + distance + de
    example: a dos cuadras del parque
  - wordType: stretch, go up to
    form: extenderse, llegar hasta, rodear, cruzar
    example: llega hasta el mar
  - wordType: lie next to, end in
    form: limitar con, lindar con, desembocar en
    example: Limita con Perú.
  - wordType: rise, stand
    form: alzarse, levantarse
    example: Allí se alza la torre.
  - wordType: on the edge, in the middle
    form: a orillas de, en pleno, a la altura de, a las afueras
    example: en pleno centro
detection:
  - - base: dar
      pos:
        - verb
    - surface: al
  - - surface: quedar
  - - base: limitar
      pos:
        - verb
    - surface: con
  - - surface: a
    - surface: orillas
    - surface: de
  - - surface: en
    - surface: pleno
related:
  - es:grammar:place-phrases-b2
  - es:grammar:articles-geography
  - es:grammar:word-order-verse
---

**Está** is right, but a town deserves better.

**Dar a**: what a door, a window or a street opens onto. **La cocina da al patio**, "The kitchen looks onto the courtyard".

**Quedar** is the everyday verb for "where is it?" in America: **¿Dónde queda la estación? Queda a dos cuadras.** It's two blocks away. Mind the **a**: **a diez minutos, a 50 kilómetros de aquí**.

**In guides and news**: **se halla, se encuentra, está ubicado, se ubica**. **El pueblo se halla a orillas del río.** The village lies on the banks of the river.

**Shape**: **El bosque se extiende hasta la frontera. La plaza está rodeada de árboles. La torre se alza en la colina.**

**Neighbors**: **Bolivia limita con** cinco países. **El río desemboca en el mar.**

**In pleno centro**: "right in the center": **pleno** also works for time: **en pleno invierno**, in the dead of winter.

Events are different: **La fiesta es en la plaza** (**ser**: takes place).
