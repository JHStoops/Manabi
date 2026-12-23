---
key: es:grammar:passive-se-customs
level: B1
pattern: se come, se celebra, se suele
meaning: saying what people do
themes:
  - style
  - verbs
formation:
  - wordType: people do it
    form: se + 3rd person
    example: Se come tarde.
  - wordType: with a plural thing
    form: se + plural verb + noun
    example: Se comen uvas.
  - wordType: people usually
    form: se suele(n) + infinitive
    example: Se suele bailar.
  - wordType: it is usual to, traditional to
    form: es costumbre, es típico, es tradición + infinitive
    example: Es costumbre brindar.
  - wordType: when it was so
    form: se + imperfect; se solía
    example: Se bailaba en la plaza.
  - wordType: is held, takes place
    form: se celebra, tiene lugar
    example: Se celebra en mayo.
detection:
  - - surface: se
    - pos:
        - verb
        - present
        - 3p
  - - surface: se
    - base: soler
      pos:
        - verb
  - - surface: es
    - surface: costumbre
    - pos:
        - verb
        - infinitive
  - - surface: se
    - surface: celebra
related:
  - es:grammar:se-impersonal
  - es:grammar:passive-se-vs-impersonal
---

How would you describe your town's festival to a visitor? You will need **se** again and again.

- En Nochevieja **se comen** doce uvas. On New Year's Eve people eat twelve grapes.
- **Se suele cenar** en familia. People usually have dinner with the family.
- La feria **se celebra** en abril. The fair is held in April.

With a plural thing the verb is plural, and **soler** too: **Se suelen comer uvas**.

Other openings, so as not to repeat **se** ten times:

- **Es costumbre** dar un regalo. It's customary to give a present.
- **Es típico** de Oaxaca.
- La gente **se disfraza** y **sale** a la calle.

For customs that are gone, use the imperfect: **Antes se bailaba toda la noche. Se solía ir a misa.**

If the verb has a **se** already, use **la gente** or **uno**: **La gente se disfraza**, never **se se disfraza**.
