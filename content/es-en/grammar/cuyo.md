---
key: es:grammar:cuyo
level: B1
pattern: cuyo hermano, cuya casa
meaning: whose
themes:
  - connecting
  - pronouns
  - style
formation:
  - wordType: whose + noun
    form: cuyo, cuya, cuyos, cuyas + noun
    example: cuyo hermano
  - wordType: agrees with what is owned
    form: el hombre cuya casa…
    example: cuya casa
  - wordType: with a preposition
    form: en cuya casa, con cuyos hijos
    example: en cuya casa
  - wordType: 'question: whose?'
    form: ¿de quién?
    example: ¿De quién es?
  - wordType: in conversation
    form: que + tiene, que su…
    example: un amigo que tiene un perro
detection:
  - - surface: cuyo
    - pos:
        - noun
  - - surface: cuya
    - pos:
        - noun
  - - surface: cuyos
    - pos:
        - noun
  - - surface: cuyas
    - pos:
        - noun
related:
  - es:grammar:cuyo-de-quien
  - es:grammar:quien-relative
  - es:grammar:relative-que-prep
---

**Cuyo** joins two sentences, like "whose".

- Es un robot. **Su** cara parece humana. → Es un robot **cuya** cara parece humana. It's a robot whose face looks human.

It agrees with the thing that comes **after** it, not with the owner:

- el autor **cuya** novela leí: the author whose novel I read
- la autora **cuyos** libros me gustan: the author whose books I like

No article is used with it: never **cuya la novela**.

It works for things too: **una película cuyo final no entendí**, "a movie whose ending I didn't understand".

It is never used to ask. "Whose is this?" is **¿De quién es esto?**

**Cuyo** belongs to books and careful speech. In conversation people avoid it: **un amigo que tiene un hermano actor**. You will also hear **que su** ("un amigo que su hermano es actor"), but do not write it.
