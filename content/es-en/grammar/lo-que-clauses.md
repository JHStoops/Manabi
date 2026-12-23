---
key: es:grammar:lo-que-clauses
level: B1
pattern: lo que me preocupa es que
meaning: what worries me is
themes:
  - connecting
  - feelings
  - style
formation:
  - wordType: what I like, want… is
    form: lo que + verb + es + noun / infinitive
    example: Lo que quiero es dormir.
  - wordType: '… is that: my feelings'
    form: lo que me gusta, preocupa es que + subjunctive
    example: Lo que me preocupa es que mienta.
  - wordType: '… is that: a fact'
    form: lo que pasa, digo, sé es que + indicative
    example: Lo que pasa es que miente.
  - wordType: what I want is for you to
    form: lo que quiero es que + subjunctive
    example: Lo que quiero es que vengas.
  - wordType: which (the whole idea)
    form: ', lo que / lo cual'
    example: …, lo que me sorprendió.
  - wordType: the problem is that
    form: el problema, la verdad es que + indicative
    example: La verdad es que no sé.
detection:
  - - surface: lo
    - surface: que
    - surface: me
    - pos:
        - verb
    - surface: es
  - - surface: lo
    - surface: que
    - surface: pasa
    - surface: es
    - surface: que
  - - surface: lo
    - surface: cual
related:
  - es:grammar:lo-que
  - es:grammar:relative-lo-que-past
  - es:grammar:subjunctive-emotion
---

Put the interesting part at the end: this is how Spanish gives weight to an idea.

- Me preocupa el futuro. → **Lo que me preocupa es** el futuro. What worries me is the future.

If a sentence follows, the usual question decides the mood. Is it a fact, or a feeling or wish about it?

- Lo que **pasa** es que no **tenemos** pruebas. The thing is that we have no proof. (fact)
- Lo que me **molesta** es que nadie **conteste**. What bothers me is that nobody answers. (feeling)
- Lo que **quiero** es que me **escuches**. What I want is for you to listen to me. (wish)

A second use: after a comma, **lo que** or **lo cual** refers to the **whole** sentence before it:

- Llegó tarde, **lo que** molestó a todos. She arrived late, which annoyed everybody.

**Lo cual** is a little more formal. Never use **que** alone here.

**La verdad es que…** opens an honest answer.
