---
key: es:grammar:numbers-style
level: C1
pattern: cerca de, en torno a, unos
meaning: rough numbers
themes:
  - numbers
  - style
  - comparison
formation:
  - wordType: about
    form: unos, cerca de, alrededor de, en torno a
    example: cerca de mil
  - wordType: some …-odd
    form: y pico, y tantos
    example: veinte y pico
  - wordType: over, under
    form: más de, por encima de; menos de, por debajo de
    example: por encima del dos por ciento
  - wordType: between; up to
    form: entre… y…, de… a…; hasta
    example: de diez a quince
  - wordType: a dozen, a hundred or so
    form: una docena, una decena, un centenar, un millar
    example: un centenar de
  - wordType: per
    form: al, por
    example: cien euros al mes
  - wordType: point, comma
    form: 1,5 / 1.5; 1.000 / 1,000
    example: uno coma cinco
detection:
  - - surface: cerca
    - surface: de
    - pos:
        - number
  - - surface: unos
    - pos:
        - number
  - - surface: un
    - surface: centenar
  - - surface: una
    - surface: docena
  - - surface: por
    - surface: encima
    - surface: de
related:
  - es:grammar:fractions-percent
  - es:grammar:quantity-agreement
  - es:grammar:mas-de-lo-que
---

Nobody remembers "9,847 people". We say "nearly ten thousand".

**Roughly:** **unos** diez mil, **cerca de** diez mil (a little under), **alrededor de** and **en torno a** (either side). The paper adds **aproximadamente**.

**With a tail:** **mil y pico** euros, "a thousand-odd euros"; **Tiene cuarenta y tantos**, "He's forty-something".

**Bundles:** **una docena** (12), **una decena** (10), **una veintena**, **un centenar** (100), **un millar** (1,000). They are nouns, so **de** follows: **un centenar de empresas**. Compare **cien empresas**.

**Limits:** **por encima del** 3 %, **por debajo de** cero. **Hasta** cien: up to a hundred.

**Rate:** **dos veces al mes, cien pesos por persona, a dos euros el kilo**.

**In figures**, Spain and much of South America write **1.000** and **1,5** ("uno coma cinco"); Mexico and Central America write **1,000** and **1.5** ("uno punto cinco"). A billion in English is **mil millones**; **un billón** is a million millions!
