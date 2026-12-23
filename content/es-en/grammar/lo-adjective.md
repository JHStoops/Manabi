---
key: es:grammar:lo-adjective
level: A2
pattern: lo bueno, lo malo
meaning: the good thing, the bad thing
themes:
  - adjectives
  - articles
formation:
  - wordType: the … thing, the … part
    form: lo + adjective
    example: lo bueno
  - wordType: about what
    form: lo + adjective + de + noun
    example: lo bueno del libro
  - wordType: with a sentence
    form: lo + adjective + es que…
    example: Lo malo es que es largo.
  - wordType: the most …
    form: lo más + adjective
    example: lo más interesante
  - wordType: the same, the other thing
    form: lo mismo, lo otro
    example: Pienso lo mismo.
  - wordType: what is mine
    form: lo mío, lo tuyo
    example: Eso es lo mío.
detection:
  - - surface: lo
    - pos:
        - adjective
    - surface: es
  - - surface: lo
    - pos:
        - adjective
    - surface: de
  - - surface: lo
    - surface: mismo
  - - surface: lo
    - pos:
        - adjective
    - surface: del
related:
  - es:grammar:lo-mas-adjective
  - es:grammar:lo-que
  - es:grammar:article-instead-possessive
---

**Lo** before an adjective turns it into an idea: "the good thing", "the difficult part", "what is strange".

- Lo bueno del libro es el final. The good thing about the book is the ending.
- Lo malo es que es muy largo. The bad thing is that it's very long.
- Lo difícil fue empezar. The hard part was getting started.

The adjective stays masculine and singular: **lo bueno**, never **lo buena**.

The verb is usually **es** or **fue**. If a whole sentence follows, use **es que**.

Compare the three articles:

- **el bueno**: the good one (a book, a man)
- **la buena**: the good one (a novel, a woman)
- **lo bueno**: what is good about it

**Lo mismo** is "the same (thing)": **Siempre dice lo mismo**, "He always says the same thing".

**Lo siento** is not this **lo**: there it means "it".
