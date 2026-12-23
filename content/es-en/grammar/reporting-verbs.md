---
key: es:grammar:reporting-verbs
level: B2
pattern: negó que, advirtió que, sugirió que
meaning: verbs that report, and their moods
themes:
  - reported speech
  - subjunctive
  - verbs
  - style
formation:
  - wordType: tell a fact
    form: afirmar, asegurar, advertir, confesar que + indicative
    example: Aseguró que era inocente.
  - wordType: ask, order, suggest
    form: pedir, exigir, sugerir, ordenar, rogar que + subjunctive
    example: Exigió que salieran.
  - wordType: deny, doubt
    form: negar, dudar que + subjunctive
    example: Negó que fuera suyo.
  - wordType: both
    form: advertir, decir, insistir en que + indicative or subjunctive
    example: Advirtió que no fuéramos.
  - wordType: + noun
    form: acusar de, culpar de, disculparse por, amenazar con
    example: Lo acusaron de robo.
  - wordType: same person
    form: negar, admitir, prometer + (haber) + infinitive
    example: Negó haber estado allí.
detection:
  - - base: negar
      pos:
        - verb
  - - base: sugerir
      pos:
        - verb
    - surface: que
  - - base: exigir
      pos:
        - verb
    - surface: que
  - - base: asegurar
      pos:
        - verb
    - surface: que
  - - base: advertir
      pos:
        - verb
    - surface: que
  - - base: amenazar
      pos:
        - verb
    - surface: con
related:
  - es:grammar:reported-past
  - es:grammar:future-in-the-past
  - es:grammar:le-agradeceria-que
---

"He said, she said…" A police report needs more precise verbs. The verb decides the mood.

**It gives information: indicative.** El testigo **aseguró que había visto** una navaja. The witness assured them that he had seen a knife.

**It wants something from someone: subjunctive.** El agente **exigió que abriéramos** la puerta. The officer demanded that we open the door. **Sugirió que llamáramos** a un abogado.

**It denies: subjunctive.** El hombre **negó que** la navaja **fuera** suya.

**Advertir, decir, insistir en** go both ways. Information: **Advirtió que había hielo**. An order: **Advirtió que no saliéramos**.

**If the person is the same, an infinitive is neat:** **Negó haber visto** nada. He denied having seen anything. **Admitió conocerla**.

**With a noun or an infinitive**, mind the preposition:

- **acusar de**: La acusaron **de** mentir.
- **amenazar con**: Amenazó **con** llamar a la policía.
- **culpar de**: Me culpan **de** todo.
