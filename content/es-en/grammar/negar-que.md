---
key: es:grammar:negar-que
level: B1
pattern: niega que sea verdad
meaning: denying
themes:
  - subjunctive
  - negation
  - reported speech
formation:
  - wordType: deny that
    form: negar que + subjunctive
    example: Niega que sea verdad.
  - wordType: deny doing
    form: negar + infinitive
    example: Niega conocerla.
  - wordType: it's not that… but
    form: no es que + subjunctive, sino que + indicative
    example: No es que no quiera, es que no puedo.
  - wordType: it isn't true that
    form: no es verdad / cierto que + subjunctive
    example: No es cierto que pague.
  - wordType: refuse to
    form: negarse a + infinitive
    example: Se niega a firmar.
  - wordType: in the past
    form: negó que + past subjunctive
    example: Negó que fuera suyo.
detection:
  - - base: negar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: no
    - surface: es
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: niega
    - surface: a
related:
  - es:grammar:subjunctive-doubt
  - es:grammar:dudo-vs-creo
  - es:grammar:pero-sino
---

To deny is to say "this is not a fact". So the subjunctive follows.

- La empresa niega que haya un pacto. The company denies that there is a pact.
- Negó que lo supiera. He denied that he knew it.

If the person denies something about himself or herself, the infinitive is simpler: **Niega haber mentido**, "She denies having lied".

A softer and very useful way to correct an idea is **no es que…, es que…**:

- No es que no me guste, es que es caro. It's not that I don't like it; it's that it's expensive.

The first part, which is **not** the reason, takes the subjunctive; the second, the true reason, the indicative.

**Negarse a** is different: "to refuse to". **Se negó a firmar**, "He refused to sign".

And **no niego que** admits something. Both moods are heard: **No niego que es difícil / sea difícil**.
