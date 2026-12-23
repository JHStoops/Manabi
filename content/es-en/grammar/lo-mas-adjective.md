---
key: es:grammar:lo-mas-adjective
level: A2
pattern: lo más importante
meaning: the most important thing
themes:
  - comparison
  - adjectives
formation:
  - wordType: the most… thing
    form: lo más + adjective
    example: lo más difícil
  - wordType: the least… thing
    form: lo menos + adjective
    example: lo menos importante
  - wordType: the best, the worst thing
    form: lo mejor, lo peor
    example: Lo mejor es el final.
  - wordType: about what
    form: lo más… de + noun
    example: lo más bonito de la ciudad
detection:
  - - surface: lo
    - surface: más
    - pos:
        - adjective
  - - surface: lo
    - surface: menos
    - pos:
        - adjective
  - - surface: lo
    - surface: mejor
  - - surface: lo
    - surface: peor
related:
  - es:grammar:superlative
  - es:grammar:lo-que
---

**Lo** before **más** and an adjective means "the most … thing" or "the most … part". There is no noun, so do not add **cosa**.

- Lo más importante es la salud. The most important thing is health.
- Lo más bonito de su cara son los ojos. The nicest part of her face is her eyes.
- Lo peor fue el viaje. The worst part was the trip.

After **lo**, the adjective stays masculine and singular: **lo más bonito**, even if you are talking about **la nariz** or **los ojos**.

The verb agrees with what comes next: **Lo más bonito son los ojos**.

Use **lo mejor** and **lo peor**, never **lo más bueno**.

Compare **la más importante**, "the most important one": there you have a noun in mind, such as **la clase**. **Lo** is for an idea.
