---
key: es:grammar:nacer-dates
level: A2
pattern: nació en 1990
meaning: birth, years and dates in the past
themes:
  - past
  - time
  - numbers
formation:
  - wordType: year
    form: en + year
    example: Nací en 1990.
  - wordType: month
    form: en + month
    example: Nació en mayo.
  - wordType: full date
    form: el + day + de + month + de + year
    example: el 4 de julio de 1985
  - wordType: reading the year
    form: '1985'
    example: mil novecientos ochenta y cinco
  - wordType: reading the year
    form: '2012'
    example: dos mil doce
detection:
  - - base: nacer
      pos:
        - verb
        - preterite
related:
  - es:grammar:dates
  - es:grammar:numbers-hundreds
  - es:grammar:preterite-regular
---

English says "I **was** born". Spanish has one verb for it, **nacer**, and uses it in the simple past, with nothing else: **Nací en 1990**.

- ¿Cuándo naciste? When were you born?
- Mi abuela nació el 4 de julio de 1945. My grandmother was born on July 4, 1945.
- Se casaron en 1970. They got married in 1970.
- El rey murió en 1808. The king died in 1808.

Use **en** for a year or a month, and **el** for a day. A full date has **de** twice: **el 4 de julio de 1945**.

You cannot read a year in two halves as in English ("nineteen ninety"). Say the whole number: **mil novecientos noventa**. For 2015, say **dos mil quince**.

For the whole of a life you can use the same past: **Vivió noventa años**, "She lived for ninety years".
