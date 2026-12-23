---
key: es:grammar:numbers-hundreds
level: A1
pattern: cien, doscientos, mil
meaning: numbers from 100
themes:
  - numbers
formation:
  - wordType: '100'
    form: cien
    example: cien pesos
  - wordType: 101 to 199
    form: ciento + number
    example: ciento veinte pesos
  - wordType: 200, 300, 400
    form: doscientos, trescientos, cuatrocientos
    example: doscientas personas
  - wordType: 500, 700, 900
    form: quinientos, setecientos, novecientos
    example: quinientos gramos
  - wordType: 600, 800
    form: seiscientos, ochocientos
    example: ochocientas casas
  - wordType: 1,000 and 2,000
    form: mil, dos mil
    example: mil dólares, dos mil dólares
detection:
  - - surface: cien
    - pos:
        - noun
  - - surface: ciento
    - pos:
        - number
  - - surface: mil
    - pos:
        - noun
related:
  - es:grammar:numbers-20
  - es:grammar:cuanto-cuesta
---

**Cien** is exactly one hundred: **cien dólares**. Before **mil** it stays the same: **cien mil**, 100,000. With a smaller number after it, it becomes **ciento**: **ciento cinco**, 105. There is no **y** after the hundreds: **doscientos diez**, 210. The **y** stays only between tens and units: **ciento treinta y dos**, 132.

From 200 to 999 the hundreds agree with the noun: **doscientos libros**, but **doscientas sillas**. Three are irregular: **quinientos** (500), **setecientos** (700) and **novecientos** (900).

**Mil** is "a thousand", with no **un**: **mil pesos**. It does not change: **tres mil pesos**.

- El teléfono cuesta trescientos dólares. The phone costs 300 dollars.
- Hay quinientas personas en el teatro. There are 500 people in the theater.
- Es de mil novecientos ochenta. It is from 1980.

Years are read as one full number, never in pairs as in English.
