---
key: es:grammar:de-ahi-que
level: B2
pattern: de ahí que
meaning: that is why
themes:
  - connecting
  - subjunctive
  - style
formation:
  - wordType: hence, which is why
    form: de ahí que + subjunctive
    example: De ahí que haya tanto ruido.
  - wordType: hence + noun
    form: de ahí + noun
    example: De ahí el ruido.
  - wordType: so (writing)
    form: por lo que, con lo que, de modo que + indicative
    example: por lo que cerraron
  - wordType: therefore
    form: por consiguiente, por lo tanto, en consecuencia
    example: Por consiguiente, cierra.
  - wordType: so… that
    form: tan / tanto… que; hasta el punto de que
    example: tan alto que se ve
  - wordType: so that (aim)
    form: de modo que, de forma que + subjunctive
    example: de modo que se vea
detection:
  - - surface: de
    - surface: ahí
    - surface: que
  - - surface: de
    - surface: ahí
    - pos:
        - article
  - - surface: por
    - surface: lo
    - surface: que
  - - surface: por
    - surface: consiguiente
related:
  - es:grammar:tan-que
  - es:grammar:connectors-argument
---

**De ahí que** means "that is why". It has a peculiarity: what follows is already known, and you only explain it. So the verb is **subjunctive**.

- La ciudad creció sin plan. **De ahí que** las calles **sean** tan estrechas. The city grew without a plan. That's why the streets are so narrow.

Its brothers give the consequence as news, and take the indicative:

- El metro no llega, **por lo que** todos **usan** el coche.
- El edificio es viejo. **Por consiguiente**, su mantenimiento **cuesta** mucho.

If you have only a noun, no **que**: **De ahí su nombre**, "Hence its name".

**De modo que** has two lives:

- Cerraron la calle, **de modo que tuvimos** que andar. (result: indicative)
- Cerraron la calle **de modo que** nadie **pudiera** pasar. (aim: subjunctive)

In conversation, **así que** and **por eso** are quite enough.
