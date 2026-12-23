---
key: es:grammar:indefinite-algo-nada
level: A1
pattern: algo, nada, alguien, nadie
meaning: something, nothing, someone, no one
themes:
  - pronouns
  - negation
formation:
  - wordType: thing, yes
    form: algo
    example: Veo algo.
  - wordType: thing, no
    form: no + verb + nada
    example: No veo nada.
  - wordType: person, yes
    form: alguien
    example: Alguien vive aquí.
  - wordType: person, no
    form: no + verb + nadie; nadie + verb
    example: No hay nadie. Nadie viene.
detection:
  - - surface: algo
  - - surface: alguien
  - - surface: nadie
  - - surface: nada
      pos:
        - pronoun
related:
  - es:grammar:no-negation
  - es:grammar:personal-a
---

**Algo** (something) and **nada** (nothing) are for things. **Alguien** (someone) and **nadie** (no one) are for people. None of them ever changes.

After the verb, **nada** and **nadie** need **no** before it. Two negatives are right in Spanish: **No veo nada**, "I don't see anything".

If **nadie** comes first, there is no **no**: **Nadie viene**, "No one is coming".

- ¿Quieres algo de beber? Do you want something to drink?
- ¿Hay alguien en casa? Is there anyone at home?
- No conozco a nadie aquí. I don't know anyone here.

In questions, "anything" is **algo** and "anyone" is **alguien**.

As with other people, **a** comes before **alguien** and **nadie** when someone does something to them: **Veo a alguien**.
