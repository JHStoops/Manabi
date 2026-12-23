---
key: es:grammar:cuyo-de-quien
level: A2
pattern: ¿de quién es?
meaning: whose is it?
themes:
  - questions
  - pronouns
formation:
  - wordType: whose is…?
    form: ¿de quién es + thing?
    example: ¿De quién es esta bolsa?
  - wordType: whose are…?
    form: ¿de quién son + things?
    example: ¿De quién son las llaves?
  - wordType: more than one owner
    form: ¿de quiénes?
    example: ¿De quiénes son?
  - wordType: it belongs to…
    form: es de + person
    example: Es de Ana.
  - wordType: it is mine
    form: es mío, tuyo, suyo, nuestro
    example: Es mía.
detection:
  - - surface: de
    - surface: quién
    - base: ser
      pos:
        - verb
  - - surface: de
    - surface: quiénes
    - base: ser
      pos:
        - verb
related:
  - es:grammar:long-possessives
  - es:grammar:ser-de
  - es:grammar:possessives
---

Spanish has no word for "whose" in a question. It asks "**of whom** is it?"

- ¿De quién es este local? Whose place is this?
- ¿De quién son estas llaves? Whose keys are these?

**De** comes first and can never go to the end. The verb agrees with the thing: **es** for one, **son** for several.

To answer, use **de** and the person, or a long possessive:

- Es de mi hermana. It's my sister's.
- Son de los vecinos. They're the neighbors'.
- Es mío. / Es mía. It's mine.

**Suyo** can be his, hers, yours or theirs, so people often prefer **de él, de ella, de ustedes**: **Es de ella**, "It's hers".

The same question can ask who made something: **¿De quién es este cuadro? —De Frida Kahlo**.

In books you will also meet **cuyo**, "whose" in the middle of a sentence. You only need to recognize it.
