---
key: es:grammar:ordinals
level: A1
pattern: primero, segundo, tercero
meaning: first, second, third
themes:
  - numbers
  - adjectives
formation:
  - wordType: 1st, 2nd
    form: primero, segundo
    example: la primera calle, el segundo día
  - wordType: 3rd, 4th, 5th
    form: tercero, cuarto, quinto
    example: la tercera puerta
  - wordType: 6th, 7th, 8th
    form: sexto, séptimo, octavo
    example: la octava semana
  - wordType: 9th, 10th
    form: noveno, décimo
    example: el décimo edificio
  - wordType: shorter
    form: primer, tercer + masculine noun
    example: el primer día, el tercer día
detection:
  - - surface: primera
    - pos:
        - noun
  - - surface: primer
    - pos:
        - noun
  - - surface: segundo
    - pos:
        - noun
  - - surface: segunda
    - pos:
        - noun
  - - surface: tercera
    - pos:
        - noun
  - - surface: tercer
    - pos:
        - noun
  - - surface: cuarta
    - pos:
        - noun
related:
  - es:grammar:adjective-position
  - es:grammar:numbers-20
---

Words like "first" and "second" go before the noun and agree with it: **el segundo día, la segunda calle, los primeros años**.

**Primero** and **tercero** lose the **-o** before a masculine noun: **el primer edificio, el tercer edificio**. The feminine does not change: **la primera calle, la tercera calle**. Alone they are complete too: **Soy el primero**, "I am the first".

- Mi casa es la cuarta de la calle. My house is the fourth on the street.
- Es la segunda vez que vengo. It is the second time I have come here.
- La primera torre es muy antigua. The first tower is very old.

After ten, people normally use ordinary numbers: **el siglo veinte**, "the twentieth century".

Dates use ordinary numbers too, except that many people say **el primero de mayo**: **el dos de mayo, el tres de mayo**.

Short forms are written **1.º** and **2.ª**.
