---
key: es:grammar:ir-present
level: A1
pattern: voy, vas, va, vamos, van
meaning: the verb ir, to go
themes:
  - verbs
  - place
formation:
  - wordType: yo
    form: voy
    example: Voy a la playa.
  - wordType: tú
    form: vas
    example: ¿Vas al mercado?
  - wordType: usted, él, ella
    form: va
    example: Ana va al trabajo.
  - wordType: nosotros
    form: vamos
    example: Vamos al parque.
  - wordType: ustedes, ellos, ellas
    form: van
    example: Mis hijos van a la escuela.
detection:
  - - base: ir
      pos:
        - verb
    - surface: a
    - pos:
        - determiner
  - - base: ir
      pos:
        - verb
    - surface: al
  - - surface: adónde
    - base: ir
---

**Ir** means "to go". Its forms do not look like **ir**: **voy, vas, va, vamos, van**.

Put **a** before the place: **Voy a la playa**. Remember that **a + el** is **al**: **Voy al supermercado**. For "home", say **a casa**, with no article.

- ¿Adónde vas? Where are you going?
- Voy al trabajo. I am going to work.
- Los niños van a la escuela. The children go to school.
- ¡Vamos! Let's go!

**Voy** means both "I go" and "I am going". Ask with **¿adónde?** ("to where?"), also written **¿a dónde?**.

Do not use **en** for the place you go to: **Voy en la playa** is wrong. **En** is for where you are: **Estoy en la playa**.
