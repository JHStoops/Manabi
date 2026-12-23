---
key: es:grammar:pronoun-redundant
level: B2
pattern: a Marta le dije, el libro lo leí
meaning: saying it twice for emphasis
themes:
  - pronouns
  - style
formation:
  - wordType: 'to somebody: nearly always'
    form: le, les + verb + a + person
    example: Le escribí a Marta.
  - wordType: 'me, you…: always'
    form: me, te, nos + verb + a mí, a ti
    example: Me gusta a mí.
  - wordType: 'object first: must repeat'
    form: thing + lo, la, los, las + verb
    example: El libro lo leí.
  - wordType: person first
    form: a + person + le, lo, la + verb
    example: A Marta la vi.
  - wordType: everything
    form: lo + verb + todo
    example: Lo sé todo.
  - wordType: not repeated
    form: object after the verb
    example: Leí el libro.
  - wordType: no repeating if it is new, any
    form: any thing + verb
    example: Dinero no tengo.
detection:
  - - surface: le
    - pos:
        - verb
    - surface: a
  - - surface: lo
    - pos:
        - verb
    - surface: todo
  - - surface: a
    - surface: mí
related:
  - es:grammar:double-object-se
  - es:grammar:cleft-ser
  - es:grammar:subject-dropped
---

"To Marta I said it to her": in English a mistake, in Spanish good grammar.

**The one who receives.** **Le** goes with **a Marta** almost always, even if it seems too much: **Le di las entradas a Marta.** With **a mí, a ti, a él**, the little pronoun is obligatory: **Me lo dijo a mí**, never **Lo dijo a mí**.

**The thing.** After the verb, it is not repeated: **Vi la serie**. But if you begin with it, you must pick it up again:

- **La serie la vi** en casa. The series, I watched at home.
- **A los actores los conocí** ayer. The actors I met yesterday.

Why begin with it? Because we were already talking about it: **—¿Y el libro? —El libro ya lo devolví.**

**Todo** likes company: **Lo sabe todo**, "She knows everything".

**Not repeated:** things with no article, any at all: **Suerte no tuvimos**, "Luck we didn't have".

In the south of South America, **lo** also appears with a person after the verb: **Lo vi a Juan**.
