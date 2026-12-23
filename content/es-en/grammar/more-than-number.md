---
key: es:grammar:more-than-number
level: A2
pattern: más de cien
meaning: more than, with numbers
themes:
  - numbers
  - comparison
formation:
  - wordType: before a number
    form: más de, menos de + number
    example: más de cien euros
  - wordType: before a person or thing
    form: más que, menos que
    example: más que tú
  - wordType: only
    form: no… más que
    example: No tengo más que diez pesos.
  - wordType: at least, at most
    form: al menos, como máximo
    example: al menos veinte
detection:
  - - surface: más
    - surface: de
    - pos:
        - number
  - - surface: menos
    - surface: de
    - pos:
        - number
related:
  - es:grammar:comparison-mas-que
  - es:grammar:numbers-hundreds
  - es:grammar:comparatives-review
---

"More than" is **más que** when you compare two people or things, but **más de** before a number or an amount.

- Tengo más de mil dólares en el banco. I have more than a thousand dollars in the bank.
- La casa costó menos de lo que pensaba, pero más de cien mil dólares. The house cost less than I thought, but more than a hundred thousand dollars.
- Ana gana más que yo. Ana earns more than I do.

The same goes for age and time: **más de treinta años**, **menos de una hora**. **Un** and **una** count as numbers here, and so does **la mitad**: **más de la mitad**, "more than half".

**No… más que** is different. It means "only": **No tengo más que diez pesos** is "I only have ten pesos". **No tengo más de diez pesos** is "I have no more than ten pesos": ten or fewer.

For "at least", say **al menos** or **por lo menos**. For "about", use **unos** or **unas**: **unos cien euros**.
