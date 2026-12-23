---
key: es:grammar:hubo-habia
level: A2
pattern: había, hubo
meaning: there was, there were
themes:
  - past
formation:
  - wordType: in the picture
    form: había + one or many
    example: Había una plaza. Había dos plazas.
  - wordType: it happened
    form: hubo + one or many
    example: Hubo un accidente. Hubo dos accidentes.
  - wordType: no, none
    form: no había, no hubo
    example: No había luz.
detection:
  - - base: haber
      pos:
        - verb
        - imperfect
    - pos:
        - noun
  - - base: haber
      pos:
        - verb
        - imperfect
    - pos:
        - determiner
  - - base: haber
      pos:
        - verb
        - imperfect
    - pos:
        - number
  - - surface: hubo
related:
  - es:grammar:hay
  - es:grammar:imperfect-description
---

**Hay** has two forms in the past, and both are "there was" and "there were".

**Había** describes: it says what was there, in the picture.

- Había una iglesia en la plaza. There was a church in the square.
- En el pueblo no había médico. There was no doctor in the village.

**Hubo** tells what happened: an accident, a fire, a party, a meeting.

- Anoche hubo un incendio. There was a fire last night.
- Hubo dos fiestas en mayo. There were two parties in May.

A good test: if "took place" fits in English, use **hubo**.

Like **hay**, these words have only one form for one thing or many: **había dos casas, hubo dos accidentes**. You will hear **habían dos casas** from many speakers, but careful Spanish keeps **había**.

As with **hay**, do not use **el** or **la** after them: "The church was in the square" is **La iglesia estaba en la plaza**.
