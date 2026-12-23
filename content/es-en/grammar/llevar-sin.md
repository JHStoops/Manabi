---
key: es:grammar:llevar-sin
level: A2
pattern: llevo días sin dormir
meaning: how long you have not done something
themes:
  - time
  - negation
  - past
formation:
  - wordType: time without doing it
    form: llevar + time + sin + infinitive
    example: Llevo dos días sin dormir.
  - wordType: the same
    form: hace + time + que no + present
    example: Hace dos días que no duermo.
  - wordType: in the past
    form: llevaba + time + sin + infinitive
    example: Llevaba un mes sin trabajar.
  - wordType: doing it
    form: llevar + time + gerund
    example: Llevo un año trabajando aquí.
  - wordType: asking
    form: ¿cuánto tiempo llevas sin…?
    example: ¿Cuánto llevas sin fumar?
detection:
  - - base: llevar
      pos:
        - verb
    - surface: sin
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:llevar-gerund
  - es:grammar:sin-infinitive
  - es:grammar:hace-que-present
  - es:grammar:seguir-gerund-past
---

You know **Llevo dos años trabajando aquí**, "I have been working here for two years". For the opposite, change the **-ndo** form to **sin** and an infinitive.

- Llevo tres días sin fumar. I haven't smoked for three days.
- La empresa lleva un año sin crecer. The company hasn't grown for a year.
- Llevamos horas sin internet. We've had no Internet for hours.

The time goes in the middle, right after **llevar**.

You can say the same with **hace**: **Hace tres días que no fumo**. Notice the present: English says "I haven't smoked", but for a Spanish speaker it is still true now.

For a time in the past, use the imperfect: **Llevaba meses sin verla cuando me llamó**, "I hadn't seen her for months when she called me".

Never use the simple past of **llevar** here.
