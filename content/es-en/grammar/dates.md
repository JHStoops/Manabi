---
key: es:grammar:dates
level: A1
pattern: el 3 de mayo
meaning: saying the date
themes:
  - time
  - numbers
formation:
  - wordType: today
    form: es + number + de + month
    example: Hoy es 3 de mayo.
  - wordType: on a date
    form: el + number + de + month
    example: La fiesta es el 3 de mayo.
  - wordType: the first
    form: el primero de + month
    example: el primero de enero
  - wordType: only the month
    form: en + month
    example: en agosto
detection:
  - - pos:
        - number
    - surface: de
    - base: enero
  - - pos:
        - number
    - surface: de
    - base: febrero
  - - pos:
        - number
    - surface: de
    - base: marzo
  - - pos:
        - number
    - surface: de
    - base: abril
  - - pos:
        - number
    - surface: de
    - base: mayo
  - - pos:
        - number
    - surface: de
    - base: junio
  - - pos:
        - number
    - surface: de
    - base: julio
  - - pos:
        - number
    - surface: de
    - base: agosto
  - - pos:
        - number
    - surface: de
    - base: septiembre
  - - pos:
        - number
    - surface: de
    - base: octubre
  - - pos:
        - number
    - surface: de
    - base: noviembre
  - - pos:
        - number
    - surface: de
    - base: diciembre
---

The day comes first, then the month, joined with **de**: **el tres de mayo**, "May 3". For "on May 3", say **el tres de mayo**: there is no word for "on".

Use normal numbers: **el dos, el tres, el veinte**. Only the first of the month is special: **el primero de enero**. In Spain people say **el uno de enero**.

- ¿Qué día es hoy? What day is it today?
- Hoy es cuatro de julio. Today is July 4.
- La fiesta es el diez de abril. The party is on April 10.
- Las clases terminan en junio. Classes end in June.

Months have small letters. In numbers, the day is first too: 3/5 is **el tres de mayo**, not March 5.
