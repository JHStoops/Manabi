---
key: es:grammar:with-me
level: A1
pattern: conmigo, para ti, sin él
meaning: me and you after a preposition
themes:
  - pronouns
formation:
  - wordType: with me, with you
    form: conmigo, contigo
    example: ¿Vienes conmigo?
  - wordType: me, you (to a friend)
    form: para, sin, de, a… + mí, ti
    example: Es para ti.
  - wordType: everyone else
    form: preposition + él, ella, usted, nosotros…
    example: sin él, con ella
  - wordType: between
    form: entre tú y yo
    example: entre tú y yo
detection:
  - - surface: conmigo
  - - surface: contigo
  - - pos:
        - preposition
    - surface: mí
  - - pos:
        - preposition
    - surface: ti
related:
  - es:grammar:a-mi-me-gusta
---

After a small word like **para, de, sin** or **a**, "me" is **mí** and "you" is **ti**: **Es para mí**, "It is for me"; **No voy sin ti**, "I am not going without you".

With **con** there are two special words: **conmigo**, "with me", and **contigo**, "with you". Never say **con mí** or **con ti**.

For everyone else, use the words you know: **con él, sin ella, para usted, de nosotros, con ellos**.

- ¿Quieres cenar conmigo? Do you want to have dinner with me?
- Este regalo es para ti. This gift is for you.
- No puedo vivir sin ella. I can't live without her.
- Hablan de nosotros. They are talking about us.

**Mí** has an accent, to keep it apart from **mi casa**. **Ti** never has one.

After **entre**, use **tú** and **yo**: **entre tú y yo**, "between you and me".
