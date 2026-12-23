---
key: es:grammar:necesitar-deber
level: A1
pattern: debo, necesito
meaning: should, need to
themes:
  - verbs
formation:
  - wordType: should, must
    form: deber + infinitive
    example: Debo salir.
  - wordType: should not, must not
    form: no + deber + infinitive
    example: No debes entrar.
  - wordType: need to
    form: necesitar + infinitive
    example: Necesito descansar.
  - wordType: need a thing
    form: necesitar + noun
    example: Necesito un boleto.
detection:
  - - base: deber
      pos:
        - verb
    - pos:
        - verb
        - infinitive
  - - base: necesitar
      pos:
        - verb
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:tener-que
  - es:grammar:hay-que
  - es:grammar:infinitive-after-verb
---

**Deber** with the dictionary form of a verb says what is right to do: "should" or "must". **Debes llevar tu pasaporte**, "You should take your passport". With **no**, it is what you must not do: **No debemos entrar**, "We must not go in".

**Necesitar** says what you need, a thing or an action: **Necesito una maleta. Necesito comprar una maleta.** Nothing goes between the two verbs.

- Debo reservar el hotel hoy. I should book the hotel today.
- No debes nadar aquí. You must not swim here.
- ¿Necesitas ayuda? Do you need help?

Do not add **que** or **a**: **debo salir**, but **tengo que salir**.

**Tengo que** is stronger, because something makes you do it: **Tengo que trabajar**. **Debo** is more like a duty or good advice. **No debes** is "you must not"; **no tienes que** is only "you don't have to".
