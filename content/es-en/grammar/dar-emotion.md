---
key: es:grammar:dar-emotion
level: A2
pattern: me da miedo, me da pena
meaning: things that scare you or make you sad
themes:
  - feelings
  - verbs
  - pronouns
formation:
  - wordType: one thing
    form: me da + feeling
    example: La oscuridad me da miedo.
  - wordType: several things
    form: me dan + feeling
    example: Los ratones me dan miedo.
  - wordType: doing something
    form: me da + feeling + infinitive
    example: Me da pena dejarlo.
  - wordType: to whom
    form: me, te, le, nos, les
    example: A Luis le da envidia.
  - wordType: common feelings
    form: miedo, pena, risa, vergüenza, envidia, alegría, sueño
    example: ¡Me da risa!
detection:
  - - base: dar
      pos:
        - verb
    - surface: miedo
  - - base: dar
      pos:
        - verb
    - surface: pena
  - - base: dar
      pos:
        - verb
    - surface: risa
  - - base: dar
      pos:
        - verb
    - surface: vergüenza
  - - base: dar
      pos:
        - verb
    - surface: envidia
  - - base: dar
      pos:
        - verb
    - surface: alegría
related:
  - es:grammar:gustar-family
  - es:grammar:tener-expressions
  - es:grammar:emotions-preterite
---

Spanish says that a thing **gives** you a feeling. The pattern is the one that you know from **gustar**: the thing is the subject, and the person is **me, te, le, nos, les**.

- Las gallinas le dan miedo a mi hijo. My son is scared of hens.
- Me da pena ver un león en una jaula. It makes me sad to see a lion in a cage.
- Su cara me da risa. His face makes me laugh.

The verb agrees with the thing: **me da miedo el tigre, me dan miedo los tigres**. With an infinitive, it is always **da**: **Me da vergüenza cantar**.

Compare **tener miedo**: **Tengo miedo**, "I'm scared", speaks of you now; **Me da miedo**, "It scares me", speaks of the thing.

In Mexico and Central America, **me da pena** often means "I'm embarrassed". In Spain and the south, it means "it makes me sad".
