---
key: es:grammar:alegrarse-de
level: A2
pattern: me alegro de verte
meaning: glad to, sorry to
themes:
  - feelings
  - verbs
formation:
  - wordType: glad to do
    form: alegrarse de + infinitive
    example: Me alegro de estar aquí.
  - wordType: glad about
    form: alegrarse de / por + noun
    example: Me alegro por ti.
  - wordType: very happy to
    form: estar encantado de + infinitive
    example: Estoy encantada de conocerte.
  - wordType: sorry to
    form: sentir / lamentar + infinitive
    example: Siento llegar tarde.
  - wordType: it makes me happy
    form: me alegra + infinitive
    example: Me alegra verte.
detection:
  - - surface: me
    - base: alegrar
      pos:
        - verb
    - surface: de
  - - surface: te
    - base: alegrar
      pos:
        - verb
    - surface: de
  - - surface: se
    - base: alegrar
      pos:
        - verb
    - surface: de
  - - surface: nos
    - base: alegrar
      pos:
        - verb
    - surface: de
  - - base: encantado
    - surface: de
    - pos:
        - verb
        - infinitive
  - - surface: siento
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:reflexive-feelings
  - es:grammar:verbs-with-prepositions
  - es:grammar:gustar-family
---

To say that you are glad about what you are doing, use **alegrarse de** and an infinitive.

- Me alegro de verte. I'm glad to see you.
- Se alegraron mucho de recibir tu carta. They were very glad to get your letter.
- Me alegro por ustedes. I'm happy for you.

**¡Me alegro!** alone is the best answer to good news: "I'm glad!"

**Estoy encantado de** and **encantada de** are warmer and more formal: **Estoy encantada de conocerla**.

For "sorry", **siento** goes straight to the infinitive, with no **de**: **Siento llegar tarde**, "I'm sorry I'm late". For a noun, say **Siento lo de tu padre**, "I'm sorry about your father", or only **Lo siento**.

These patterns work when the same person feels and acts: **I** am glad that **I** see you. "I'm glad that **you** are here" needs another form of the verb, which you will learn later.

**Me alegra verte** says the same as **Me alegro de verte**: there, seeing you is what makes me happy, as with **gustar**.
