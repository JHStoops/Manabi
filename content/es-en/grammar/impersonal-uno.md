---
key: es:grammar:impersonal-uno
level: B1
pattern: uno nunca sabe
meaning: one, you, people in general
themes:
  - pronouns
  - style
formation:
  - wordType: one, you; includes me
    form: uno, una + verb (3rd person)
    example: Uno nunca sabe.
  - wordType: everybody, nobody special
    form: se + verb
    example: Se vive bien.
  - wordType: 'in talk: you'
    form: tú + verb
    example: Si comes mal, enfermas.
  - wordType: they
    form: third person plural
    example: Dicen que…
  - wordType: with se verbs only uno
    form: uno se…
    example: Uno se acostumbra.
  - wordType: people
    form: la gente + singular
    example: La gente cree que…
detection:
  - - surface: uno
    - pos:
        - verb
  - - surface: uno
    - surface: se
    - pos:
        - verb
  - - surface: uno
    - surface: nunca
    - pos:
        - verb
related:
  - es:grammar:se-impersonal
  - es:grammar:impersonal-3p
  - es:grammar:passive-se-vs-impersonal
---

Who is "you" in "You never know"? Everybody and nobody. Spanish has several ways to say it.

- **Uno** nunca sabe. One never knows. (and I speak from my own experience)
- **Se** aprende mucho aquí. You learn a lot here. (it is true for anybody)
- **Tú** haces un experimento y nunca sale igual. You do an experiment, and it never comes out the same. (chatting)
- **Dicen** que es peligroso. They say it's dangerous. (other people, not me)

**Uno** has a special job. Verbs such as **levantarse, cansarse** already have a **se**, and Spanish does not allow two. So "one gets used to it" can only be **Uno se acostumbra**, never **se se acostumbra**.

A woman may say **una** about herself: **Una se cansa de esperar**. Many women say **uno** too.

**La gente** is singular: **La gente piensa**. "Most people" is **la mayoría de la gente**.
