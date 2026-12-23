---
key: es:grammar:a-mi-me-gusta
level: A1
pattern: a mí me gusta, a ella le gusta
meaning: saying who likes it
themes:
  - pronouns
  - feelings
formation:
  - wordType: I
    form: a mí me gusta
    example: A mí me gusta el rock.
  - wordType: you
    form: a ti te gusta
    example: A ti te gusta el jazz.
  - wordType: he, she, you (polite)
    form: a él, a ella, a usted le gusta
    example: A ella le gusta bailar.
  - wordType: we
    form: a nosotros nos gusta
    example: A nosotros nos gusta el cine.
  - wordType: they, you all
    form: a ellos, a ustedes les gusta
    example: A ellos les gusta leer.
  - wordType: a name
    form: a + name + le gusta
    example: A Ana le gusta el arte.
detection:
  - - surface: a
    - pos:
        - pronoun
    - base: me
    - base: gustar
  - - surface: a
    - pos:
        - pronoun
    - base: te
    - base: gustar
  - - surface: a
    - pos:
        - pronoun
    - base: le
    - base: gustar
  - - surface: a
    - pos:
        - pronoun
    - base: nos
    - base: gustar
---

**Le gusta** does not say who: it could be he, she or you. Add **a** and the person at the start: **A Ana le gusta el jazz**. You still need **le**, even with the name.

For "I" and "you", say **a mí** and **a ti** to compare people. The accent on **mí** tells it from **mi** (my). **Ti** has no accent.

- A mí me gusta el rock, pero a él no. I like rock, but he doesn't.
- A mis padres les gusta el teatro. My parents like the theater.
- ¿A quién le gusta bailar? Who likes to dance?
- Al profesor le gusta la guitarra. The teacher likes the guitar.

Do not say **Yo me gusta** or **Ana le gusta**: the **a** must be there.
