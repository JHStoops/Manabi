---
key: es:grammar:preterite-anterior
level: C1
pattern: apenas hubo salido
meaning: an old tense for written stories
themes:
  - past
  - style
  - time
formation:
  - wordType: had just done
    form: hubo + participle
    example: apenas hubo salido
  - wordType: no sooner
    form: apenas, no bien, tan pronto como, así que
    example: no bien hubo hablado
  - wordType: once, when
    form: cuando, en cuanto, una vez que + hubo + participle
    example: cuando hubieron comido
  - wordType: people
    form: hube, hubiste, hubo, hubimos, hubieron
    example: hubimos llegado
  - wordType: in talk
    form: apenas + preterite
    example: apenas salió
  - wordType: general "had"
    form: había + participle
    example: ya había salido
detection:
  - - surface: hubo
    - pos:
        - verb
        - participle
  - - surface: hubieron
    - pos:
        - verb
        - participle
  - - surface: apenas
    - pos:
        - verb
        - preterite
related:
  - es:grammar:participle-absolute
  - es:grammar:en-cuanto
  - es:grammar:narrative-tenses
---

You will never have to say it, but you will read it in stories of kings and castles.

**Hubo salido** is the preterite of **haber** plus a participle. It means "had gone out", and it only appears after a time word: **apenas, no bien, en cuanto, cuando, una vez que**.

- **Apenas hubo salido** el rey, cerraron las puertas. The king had hardly gone out when they closed the gates.
- **Cuando hubieron cenado**, el almirante tomó la palabra. When they had dined, the admiral began to speak.

It says that one thing was over, and at once came the next.

Today we use the plain preterite: **Apenas salió el rey, cerraron las puertas**. English "hardly… when" has no **cuando** in Spanish.

**Había salido** is different: it is free, with no time word: **El rey ya había salido**.

Do not mix up **hubo de salir** (had to leave) and **hubo salido** (had left), nor "**hubieron** muchos" for **hubo muchos**, a common error.
