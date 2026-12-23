---
key: es:grammar:superlative
level: A1
pattern: la montaña más alta del mundo
meaning: the biggest, the best
themes:
  - comparison
  - adjectives
formation:
  - wordType: most
    form: el, la, los, las + noun + más + adjective
    example: la playa más bonita
  - wordType: least
    form: el, la, los, las + noun + menos + adjective
    example: el hotel menos caro
  - wordType: best, worst
    form: el mejor, el peor + noun
    example: el mejor restaurante
  - wordType: in, of
    form: + de
    example: del mundo, de la clase
detection:
  - - surface: el
    - pos:
        - noun
    - surface: más
    - pos:
        - adjective
  - - surface: la
    - pos:
        - noun
    - surface: más
    - pos:
        - adjective
  - - surface: los
    - pos:
        - noun
    - surface: más
    - pos:
        - adjective
  - - surface: las
    - pos:
        - noun
    - surface: más
    - pos:
        - adjective
related:
  - es:grammar:comparison-mas-que
  - es:grammar:mejor-peor
---

**Más grande** is "bigger". Put **el** or **la** and the noun in front and it becomes "the biggest": **la ciudad más grande**. The noun goes in the middle, not at the end as in English.

- Es el árbol más alto del parque. It is the tallest tree in the park.
- Son las flores más bonitas del mundo. They are the prettiest flowers in the world.
- Es el hotel menos caro. It is the least expensive hotel.

After it, English says "in" and Spanish says **de**: **del mundo**, "in the world".

**Mejor** and **peor** take no **más**, and they go before the noun: **el mejor día**, "the best day"; **la peor idea**, "the worst idea".

You can leave out a noun that is clear: **Sofía es la más alta**, "Sofía is the tallest".
