---
key: es:grammar:passive-c2
level: C2
pattern: va incluido, viene dado, darse por vencido
meaning: states with ir, venir and darse por
themes:
  - verbs
  - ser and estar
  - style
formation:
  - wordType: is (as part of the whole)
    form: ir + participle
    example: El remate va incluido.
  - wordType: is given, set (by a cause)
    form: venir + participle
    example: Viene dado por el peso.
  - wordType: go around in a state
    form: andar + participle, adjective
    example: Anda perdido.
  - wordType: consider oneself; give up
    form: darse por + participle
    example: Se dio por vencido.
  - wordType: consider something done
    form: dar por + participle
    example: dieron por terminada la obra
  - wordType: end up; be found
    form: acabar, verse, hallarse + participle
    example: Se vio atrapado.
  - wordType: come down; be knocked down
    form: venirse abajo, caer derrumbado
    example: se vino abajo
detection:
  - - base: dar
      pos:
        - verb
    - surface: por
    - pos:
        - verb
        - participle
  - - base: ir
      pos:
        - verb
    - pos:
        - verb
        - participle
  - - base: venir
      pos:
        - verb
    - pos:
        - verb
        - participle
  - - base: andar
      pos:
        - verb
    - pos:
        - verb
        - participle
related:
  - es:grammar:estar-passive
  - es:grammar:quedar-resultar
  - es:grammar:dejar-participle
  - es:grammar:nominal-style
---

**Ser** and **estar** are not the only friends of the participle. In all of these it agrees.

**Ir**: "is (already) …", as part of a set: **Los tornillos van incluidos**, "The screws are included". **Van vendidas cien casas**, "A hundred houses sold so far".

**Venir**: the state comes from somewhere: **El grosor viene dado por el peso**. "The thickness is determined by the weight." **Las piezas vienen numeradas.** They come numbered.

**Andar**: about a person, loosely: **Anda muy ocupado**.

**Dar por**: to regard as: **Dieron por terminadas las obras**, "They declared the works finished". **Lo dieron por muerto**, "They gave him up for dead".

**Darse por vencido**: "to give up". **Darse por aludido**: to take the hint. **No se dio por enterada**: she pretended not to know.

**Verse**: against one's will: **Se vieron obligados**.

**Se vino abajo**: "it collapsed": of a house, a plan, or a person: **Al oírlo, se vino abajo**.
