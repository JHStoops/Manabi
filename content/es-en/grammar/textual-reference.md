---
key: es:grammar:textual-reference
level: C1
pattern: dicho, el citado, este último
meaning: referring back in a text
themes:
  - pronouns
  - style
  - connecting
formation:
  - wordType: the said
    form: dicho, dicha + noun (no article)
    example: dicho artículo
  - wordType: the above-mentioned
    form: el citado, el mencionado + noun
    example: la citada ley
  - wordType: the latter, the former
    form: este (último), aquel; el primero, el segundo
    example: este último
  - wordType: this (whole idea)
    form: esto, ello, lo anterior
    example: por ello, todo ello
  - wordType: such
    form: tal, tales; semejante
    example: tal decisión
  - wordType: below; above
    form: a continuación, más abajo; más arriba
    example: como se dijo más arriba
  - wordType: by another name
    form: the same thing, a new noun
    example: el barco… la nave
detection:
  - - surface: este
    - surface: último
  - - surface: por
    - surface: ello
  - - surface: todo
    - surface: ello
  - - surface: lo
    - surface: anterior
  - - surface: a
    - surface: continuación
related:
  - es:grammar:lo-que-clauses
  - es:grammar:register-formal
  - es:grammar:relative-commas
---

A good text does not say the same noun five times. It points.

**With a new noun:** El presidente… **el político**… **el mandatario**. Newspapers love this.

**Dicho**, before a noun and without an article: **El artículo salió ayer. Dicho artículo…** "The said article". **El citado periodista**, the journalist mentioned above.

**Two people, one of them last:** **Luis y Pablo discutieron. Este (último) se fue.** The latter left. For the former: **aquel**, or **el primero**.

**A whole idea:** **esto**, and in formal writing **ello**: **Subieron los precios. Por ello, hubo protestas.** "Because of this…" **Todo ello** sums up.

**Tal**: **Nadie esperaba tal reacción.** Nobody expected such a reaction.

**Around the page:** **a continuación**, below, next; **más arriba**, above; **lo anterior**, the foregoing.

**El mismo** as a pronoun (_el libro y la portada del mismo_) is criticized: say **su portada**.
