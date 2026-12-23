---
key: es:grammar:infinitive-after-verb
level: A1
pattern: necesito comprar
meaning: two verbs together
themes:
  - verbs
formation:
  - wordType: need to
    form: necesito + infinitive
    example: Necesito descansar.
  - wordType: must, should
    form: debo + infinitive
    example: Debo estudiar.
  - wordType: hope to, wish to
    form: espero, deseo + infinitive
    example: Espero viajar.
  - wordType: negative
    form: no + first verb
    example: No debo salir.
detection:
  - - base: necesitar
      pos:
        - verb
    - pos:
        - verb
        - infinitive
  - - base: deber
      pos:
        - verb
    - pos:
        - verb
        - infinitive
  - - base: desear
      pos:
        - verb
    - pos:
        - verb
        - infinitive
  - - base: esperar
      pos:
        - verb
    - pos:
        - verb
        - infinitive
---

When two verbs go together, the first one changes with the person and the second stays in the dictionary form: **Necesito comprar pan**, "I need to buy bread".

English puts "to" between them. Spanish puts nothing after **necesitar** (to need), **deber** (must, should), **desear** (to wish) and **esperar** (to hope): **Necesitamos descansar**, not **necesitamos a descansar**. Only some verbs, like **ir**, take **a**: **Voy a descansar**.

- Debes comer bien. You should eat well.
- Espero viajar este año. I hope to travel this year.
- ¿Qué desea beber? What would you like to drink?

**No** goes before the first verb: **No debo llegar tarde**, "I must not arrive late".
