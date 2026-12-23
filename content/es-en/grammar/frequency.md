---
key: es:grammar:frequency
level: A1
pattern: siempre, a veces, nunca
meaning: how often
themes:
  - adverbs
  - time
formation:
  - wordType: before the verb
    form: siempre, nunca
    example: Siempre llego tarde.
  - wordType: first or last
    form: a veces
    example: A veces bailo.
  - wordType: every…
    form: cada + noun
    example: cada semana
  - wordType: how many times
    form: una vez, dos veces + a la / al
    example: dos veces a la semana
detection:
  - - surface: a
    - surface: veces
  - - surface: siempre
  - - surface: nunca
  - - base: cada
    - pos:
        - noun
  - - surface: una
    - surface: vez
  - - pos:
        - number
    - surface: veces
---

These words tell how often: **siempre** (always), **casi siempre** (almost always), **a veces** (sometimes), **casi nunca** (almost never), **nunca** (never).

**Nunca** before the verb needs no other negative word: **Nunca bebo café**. You will also hear **No bebo café nunca**, with **no** before the verb.

- Siempre como en casa. I always eat at home.
- A veces mi hermano canta. Sometimes my brother sings.
- Cada domingo leo una revista. Every Sunday I read a magazine.

You will also hear **todos los días** for "every day".

To count, use **vez**, plural **veces**: **una vez al mes**, "once a month"; **tres veces a la semana**, "three times a week".
