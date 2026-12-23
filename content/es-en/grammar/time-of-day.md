---
key: es:grammar:time-of-day
level: A1
pattern: es la una, son las dos
meaning: telling the time
themes:
  - time
  - numbers
formation:
  - wordType: one o'clock
    form: es la una
    example: Es la una y diez.
  - wordType: the other hours
    form: son las + number
    example: Son las cuatro.
  - wordType: a quarter, half past
    form: y cuarto, y media
    example: Son las seis y media.
  - wordType: before the hour
    form: menos + minutes
    example: Son las tres menos diez.
detection:
  - - surface: son
    - surface: las
    - pos:
        - number
  - - surface: es
    - surface: la
    - surface: una
---

Ask **¿Qué hora es?** Answer with **son las** and the number: **Son las dos**. Only one o'clock is **es la una**.

After the hour, add minutes with **y**: **Son las dos y diez** (2:10), **y cuarto** (a quarter past), **y media** (half past).

Before the next hour, one way is **menos**: **Son las tres menos diez** (2:50). In many countries of Latin America you will also hear **Faltan diez para las tres** or **Son diez para las tres**.

- Es la una y media. It is half past one.
- Son las ocho de la noche. It is eight at night.
- Ya son las once. It is already eleven.

Add **de la mañana**, **de la tarde** or **de la noche** to say which part of the day.
