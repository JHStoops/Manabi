---
key: es:grammar:no-double-negative
level: A1
pattern: no veo nada, no viene nadie
meaning: two negatives together
themes:
  - negation
formation:
  - wordType: after the verb
    form: no + verb + nada, nadie, nunca
    example: No viene nadie.
  - wordType: before the verb
    form: nada, nadie, nunca + verb
    example: Nadie viene.
  - wordType: with a noun
    form: no + verb + ningún, ninguna + noun
    example: No tengo ningún problema.
detection:
  - - surface: no
    - pos:
        - verb
    - surface: nada
  - - surface: no
    - pos:
        - verb
    - surface: nadie
  - - surface: no
    - pos:
        - verb
    - surface: nunca
  - - surface: no
    - pos:
        - verb
    - surface: ningún
  - - surface: no
    - pos:
        - verb
    - surface: ninguna
  - - surface: no
    - pos:
        - verb
    - surface: a
    - surface: nadie
related:
  - es:grammar:indefinite-algo-nada
  - es:grammar:alguno-ninguno
  - es:grammar:no-negation
---

In standard English two negatives are a mistake. In Spanish they are the rule. When **nada**, **nadie**, **nunca** or **ninguno** comes after the verb, you also need **no** before the verb.

- No veo nada. I don't see anything.
- No llama nadie. Nobody is calling.
- No salgo nunca. I never go out.
- No tengo ninguna duda. I have no doubts.

If the negative word comes before the verb, leave **no** out: **Nadie llama**, **Nunca salgo**. The meaning is the same.

So count what is before the verb. There must be one negative word there, and only one.

After the verb you can have several: **Nunca digo nada a nadie**, "I never say anything to anyone".

Do not use **algo** or **alguien** for "anything" and "anyone" in a negative sentence.
