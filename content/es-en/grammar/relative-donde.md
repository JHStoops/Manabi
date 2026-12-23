---
key: es:grammar:relative-donde
level: A2
pattern: la casa donde nací
meaning: the place where, in the past
themes:
  - past
  - connecting
  - place
formation:
  - wordType: something happened there
    form: place + donde + past
    example: la casa donde nací
  - wordType: you saw it, bought it, left it
    form: place + que + past
    example: la casa que compramos
  - wordType: question
    form: ¿dónde + past?
    example: ¿Dónde naciste?
detection:
  - - pos:
        - noun
    - surface: donde
    - pos:
        - verb
        - preterite
related:
  - es:grammar:donde-relative
  - es:grammar:quien-que-relative
  - es:grammar:nacer-dates
---

Use **donde** to say what happened in a place: **la casa donde nací**, "the house where I was born". English can leave "where" out ("the house I was born in"). Spanish needs **donde**.

- Visitamos el pueblo donde creció mi madre. We visited the town where my mother grew up.
- Esta es la iglesia donde se casaron. This is the church where they got married.
- No encontré el cementerio donde lo enterraron. I did not find the cemetery where they buried him.

Is the place itself what you saw, bought or left? Then use **que**: **la casa que compramos**, "the house (that) we bought". Compare **la casa donde vivimos**, "the house where we lived".

The person who acts often comes after the verb: **donde nació mi abuelo**.

With an accent, **dónde** asks a question: **¿Dónde naciste?** It keeps the accent inside a sentence too: **No sé dónde nació**.
