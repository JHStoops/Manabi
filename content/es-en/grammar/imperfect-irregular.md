---
key: es:grammar:imperfect-irregular
level: A2
pattern: era, iba, veía
meaning: three irregular verbs
themes:
  - past
  - verbs
  - ser and estar
formation:
  - wordType: yo
    form: era, iba, veía
    example: Yo era tímido.
  - wordType: tú
    form: eras, ibas, veías
    example: ¿Ibas a la playa?
  - wordType: usted, él, ella
    form: era, iba, veía
    example: Ana era alegre.
  - wordType: nosotros
    form: éramos, íbamos, veíamos
    example: Éramos pobres.
  - wordType: ustedes, ellos, ellas
    form: eran, iban, veían
    example: Iban en tren.
detection:
  - - base: ser
      pos:
        - verb
        - imperfect
  - - base: ir
      pos:
        - verb
        - imperfect
  - - base: ver
      pos:
        - verb
        - imperfect
related:
  - es:grammar:imperfect
  - es:grammar:preterite-ser-ir
---

Only three verbs do not follow the rule of the imperfect: **ser, ir** and **ver**. Their stems are special: **era, iba, veía**. All the others are regular, even **tener, hacer** and **estar**: **tenía, hacía, estaba**.

- Cuando era niña, vivía en Lima. When I was a child, I lived in Lima.
- Íbamos al circo todos los años. We used to go to the circus every year.
- Los sábados veíamos películas. On Saturdays we used to watch movies.

The forms for **nosotros** have an accent at the start: **éramos, íbamos**.

In the simple past, **fue** is both "was" and "went". Here the two verbs are different: **era** is "was", **iba** is "used to go".

Compare: **Fui al circo ayer** happened once. **Iba al circo con mi abuelo** happened many times.

"When I was a child" is **cuando era niño** or **cuando era niña**, not **cuando fui niño**.
