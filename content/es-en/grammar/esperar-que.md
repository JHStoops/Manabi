---
key: es:grammar:esperar-que
level: B1
pattern: espero que te mejores, ojalá
meaning: hoping
themes:
  - subjunctive
  - feelings
formation:
  - wordType: I hope that you…
    form: espero que + subjunctive
    example: Espero que vengas.
  - wordType: I hope to
    form: espero + infinitive
    example: Espero dormir.
  - wordType: if only, let's hope
    form: ojalá (que) + subjunctive
    example: Ojalá llueva.
  - wordType: alone, as an answer
    form: ¡Ojalá!
    example: —¿Vendrá? —¡Ojalá!
  - wordType: I hope so, I hope not
    form: espero que sí, espero que no
    example: Espero que no.
detection:
  - - base: esperar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: ojalá
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:pensar-creer-infinitive
  - es:grammar:querer-que
  - es:grammar:subjunctive-irregular
---

A hope is not a fact, so it takes the subjunctive.

- Espero que te mejores pronto. I hope you get better soon.
- Espero que no sea grave. I hope it isn't serious.

English often uses the present or the future here: "I hope it **rains**", "I hope it **will** rain". Both are **Espero que llueva**.

**Ojalá** says the same with more feeling. It came into Spanish from Arabic, and it never changes: no person, no tense. **Que** after it is optional.

- Ojalá no me duela. I hope it won't hurt.
- Ojalá que encuentren una cura. Let's hope they find a cure.

With only one person, use the infinitive: **Espero estar bien mañana**, "I hope to be well tomorrow".

Short answers: **Espero que sí**, "I hope so"; **Espero que no**, "I hope not"; **¡Ojalá!**, "I wish!"
