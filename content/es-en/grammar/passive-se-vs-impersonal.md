---
key: es:grammar:passive-se-vs-impersonal
level: B1
pattern: se busca a, se buscan
meaning: two uses of se
themes:
  - style
  - verbs
formation:
  - wordType: 'things: the verb agrees'
    form: se + verb + noun
    example: Se buscan casas.
  - wordType: 'people with a: always singular'
    form: se + singular verb + a + person
    example: Se busca a los niños.
  - wordType: 'no object: singular'
    form: se + singular verb
    example: Se vive bien.
  - wordType: people as a kind, no a
    form: se + plural verb + noun
    example: Se buscan camareros.
  - wordType: with a pronoun
    form: se + lo, la, los, las, le
    example: Se los busca.
detection:
  - - surface: se
    - pos:
        - verb
        - present
        - 3p
    - pos:
        - noun
  - - surface: se
    - pos:
        - verb
        - present
        - 3s
    - surface: a
related:
  - es:grammar:passive-se
  - es:grammar:se-impersonal
  - es:grammar:passive-ser
  - es:grammar:impersonal-uno
---

You have used **se** in signs since A1: **Se vende casa**. Now let's put order in it.

**1. With things, the verb agrees.** They are, in a way, the subject.

- Se **vende** una bicicleta. / Se **venden** dos bicicletas.
- Se **han descubierto** partículas nuevas. New particles have been discovered.

**2. With particular people, there is an a, and the verb stays singular.**

- Se **busca a** los culpables. They are looking for the culprits.
- Se **admira a** los científicos. Scientists are admired.

**3. With no object, singular.** Se duerme bien aquí.

Why the **a**? **Se admiran los científicos** would mean that they admire themselves, or each other!

If you look for **any** person of a kind, treat them as things: **Se buscan investigadores**, "Researchers wanted".

You may read **Se vende casas** on a wall. It is common, but careful writers avoid it.
