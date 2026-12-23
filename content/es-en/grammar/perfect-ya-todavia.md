---
key: es:grammar:perfect-ya-todavia
level: A2
pattern: ya he comido, todavía no
meaning: already and not yet
themes:
  - time
  - verbs
  - adverbs
formation:
  - wordType: already
    form: ya + perfect
    example: Ya he comido.
  - wordType: yet?
    form: ¿ya + perfect?
    example: ¿Ya has terminado?
  - wordType: not yet
    form: todavía no / aún no + perfect
    example: Todavía no he terminado.
  - wordType: short answers
    form: ya, todavía no
    example: —¿Ya? —Todavía no.
detection:
  - - surface: ya
    - base: haber
      pos:
        - verb
        - present
    - pos:
        - verb
        - participle
  - - surface: todavía
    - surface: no
    - base: haber
      pos:
        - verb
        - present
  - - surface: aún
    - surface: no
    - base: haber
      pos:
        - verb
        - present
related:
  - es:grammar:ya-todavia
  - es:grammar:present-perfect
  - es:grammar:ya-no
---

For things on a list, use **ya** and **todavía no** with the perfect.

- Ya he ordenado mi cuarto. I have already tidied my room.
- ¿Ya has entregado el informe? Have you turned in the report yet?
- Todavía no he revisado las notas. I haven't checked the notes yet.

English "yet" has two translations: in a question it is **ya**; in a negative sentence it is **todavía no**.

**Aún no** is the same as **todavía no**, a little more formal.

**Ya** goes before **he**, or at the end: **He terminado ya**. Never put it in the middle.

In Latin America, people very often use the simple past here: **¿Ya terminaste? Ya comí**. Both are correct. With **todavía no**, the perfect or the present are more usual: **Todavía no he comido**.

Do not mix up **todavía no** (not yet) with **ya no** (not anymore).
