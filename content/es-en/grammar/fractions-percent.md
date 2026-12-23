---
key: es:grammar:fractions-percent
level: A2
pattern: la mitad, un tercio, el diez por ciento
meaning: fractions and percentages
themes:
  - numbers
formation:
  - wordType: 1/2
    form: la mitad (de)
    example: la mitad de mi sueldo
  - wordType: 1/3, 1/4
    form: un tercio, un cuarto (de)
    example: un tercio del dinero
  - wordType: 2/3, 3/4
    form: dos tercios, tres cuartos
    example: tres cuartos de hora
  - wordType: '%'
    form: el / un + number + por ciento (de)
    example: el veinte por ciento de la gente
  - wordType: with a noun
    form: medio, media
    example: medio kilo, media hora
detection:
  - - surface: la
    - surface: mitad
  - - surface: por
    - surface: ciento
  - - surface: un
    - surface: tercio
  - - surface: un
    - surface: cuarto
    - surface: de
related:
  - es:grammar:numbers-hundreds
  - es:grammar:more-than-number
---

"Half" has two words. **La mitad** is a noun, "the half", and takes **de**: **la mitad del dinero**. **Medio** and **media** are adjectives before a measure, with no **un**: **medio kilo, media hora**.

- Gasto la mitad de mi sueldo en el alquiler. I spend half of my salary on rent.
- Un tercio de los clientes paga en efectivo. A third of the customers pay in cash.
- El diez por ciento de la población es muy rica. Ten percent of the population is very rich.

For percentages, Spanish puts **el** or **un** in front: **el veinte por ciento**. The sign is written after the number: **20 %**. It is **por ciento**, in two words. **El porcentaje** is "the percentage".

For **el diez por ciento de los clientes**, the verb can be singular or plural: **paga** or **pagan**.

In numbers with decimals, some countries write a point (**3.5**) and others a comma (**3,5**): **tres punto cinco, tres coma cinco**.
