---
key: es:grammar:superlative-de
level: A2
pattern: la mejor película del año
meaning: the best in the group
themes:
  - comparison
  - adjectives
formation:
  - wordType: the most … in
    form: el, la + noun + más + adjective + de
    example: la serie más larga de la historia
  - wordType: the least … in
    form: el, la + noun + menos + adjective + de
    example: el menos conocido del grupo
  - wordType: the best, the worst
    form: el mejor, la peor + noun + de
    example: la mejor actriz del mundo
  - wordType: one of the most
    form: uno de los más, una de las más
    example: una de las más famosas
  - wordType: that I have seen
    form: que + perfect
    example: la mejor que he visto
detection:
  - - surface: la
    - surface: mejor
  - - surface: el
    - surface: mejor
  - - surface: la
    - surface: peor
  - - surface: el
    - surface: peor
  - - surface: los
    - surface: mejores
  - - surface: las
    - surface: mejores
related:
  - es:grammar:superlative
  - es:grammar:mejor-peor
  - es:grammar:lo-mas-adjective
  - es:grammar:present-perfect
---

English says "the best movie **in** the world"; Spanish says **de**: **la mejor película del mundo**.

- Es la serie más divertida del año. It's the funniest series of the year.
- Es el actor menos conocido del grupo. He's the least known actor in the group.
- Son los mejores músicos de la ciudad. They're the best musicians in the city.

**Mejor** and **peor** go before the noun, with no **más**. The others go after it: **la película más larga**.

There is only one article: **la película más larga**, not **la película la más larga**.

"One of the" agrees with the noun: **una de las comedias más famosas, uno de los mejores directores**.

To say "ever", add **que he visto** and the like: **Es la mejor película que he visto**, "It's the best movie I've ever seen". Many people add **en mi vida**.
