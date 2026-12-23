---
key: es:grammar:lo-neuter
level: B1
pattern: lo de ayer, lo mío
meaning: the matter of, my thing
themes:
  - pronouns
  - articles
  - style
formation:
  - wordType: the … thing, part
    form: lo + masculine adjective
    example: lo bueno
  - wordType: that business of
    form: lo de + noun, infinitive
    example: lo de ayer
  - wordType: how + adjective
    form: lo + adjective + que
    example: lo difícil que es
  - wordType: how + adverb
    form: lo + adverb + que
    example: lo bien que canta
  - wordType: stands for an idea
    form: lo with ser, estar, saber
    example: —¿Es rica? —Lo es.
  - wordType: what, which
    form: lo que, lo cual
    example: lo que dices
  - wordType: set phrases
    form: por lo general, a lo mejor, a lo lejos
    example: a lo mejor
detection:
  - - surface: lo
    - pos:
        - adjective
  - - surface: lo
    - surface: de
  - - surface: lo
    - pos:
        - adjective
    - surface: que
  - - surface: lo
    - surface: bien
    - surface: que
  - - surface: a
    - surface: lo
    - surface: mejor
related:
  - es:grammar:lo-adjective
  - es:grammar:lo-que
  - es:grammar:lo-que-clauses
---

Spanish nouns are masculine or feminine. **Lo** is for what has no gender: ideas, qualities, whole situations.

**The … thing.** Lo mejor es la gente. The best thing is the people.

**Lo de** picks up a matter that both speakers know: **¿Sabes lo de Marta?** "Have you heard about Marta?"

**How…!** Here the adjective agrees with its noun, though **lo** never changes:

- No sabes lo **difícil** que es. You don't know how hard it is.
- Me sorprende lo **caras** que son las casas. I'm surprised how expensive houses are.
- Mira lo **bien** que baila. Look how well she dances.

**It, so.** With **ser, estar** and **parecer**, **lo** repeats a whole description, even a feminine or plural one:

- —¿Son pobres? —Sí, **lo** son. Yes, they are.

A few phrases to keep: **a lo mejor**, "maybe" (with the indicative!), **por lo general**, "generally", **por lo menos**, "at least".
